#!/usr/bin/env python3
"""Build and inspect the reproducible OpenAI plugin archive using the standard library."""
import pathlib
import stat
import struct
import zlib
import sys
import zipfile

FILES = ('plugin.json', 'mcp.json', 'assets/icon.png', 'skills/lounge-occupancy/SKILL.md')
CLAUDE_FILES = ('.claude-plugin/plugin.json', '.mcp.json', 'README.md', 'LICENSE', '.claude-plugin/icon.png', 'skills/lounge-occupancy/SKILL.md')


def check_png(filename):
    data = filename.read_bytes()
    if len(data) > 5 * 1024 * 1024 or not data.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('Invalid PNG signature or size')
    position = 8
    chunks = []
    compressed = bytearray()
    while position < len(data):
        if position + 12 > len(data):
            raise ValueError('Truncated PNG chunk')
        size = struct.unpack_from('>I', data, position)[0]
        end = position + 12 + size
        if end > len(data):
            raise ValueError('Truncated PNG chunk data')
        kind = data[position + 4:position + 8]
        payload = data[position + 8:position + 8 + size]
        crc = struct.unpack_from('>I', data, position + 8 + size)[0]
        if zlib.crc32(kind + payload) != crc:
            raise ValueError('PNG checksum mismatch')
        chunks.append(kind)
        if kind == b'IHDR':
            if len(chunks) != 1 or size != 13:
                raise ValueError('Invalid PNG header')
            width, height = struct.unpack_from('>II', payload)
            if width != height or not 48 <= width <= 4096:
                raise ValueError('Invalid PNG dimensions')
        elif kind == b'IDAT':
            compressed.extend(payload)
        elif kind == b'IEND':
            if size or end != len(data):
                raise ValueError('Invalid PNG end')
            break
        elif kind[0] & 32 == 0 and kind != b'PLTE':
            raise ValueError('Unknown critical PNG chunk')
        position = end
    if not chunks or chunks[-1] != b'IEND' or b'IDAT' not in chunks or chunks.count(b'IHDR') != 1:
        raise ValueError('Missing critical PNG chunks')
    if not compressed:
        raise ValueError('Empty PNG image data')


def pack(root, output, files):
    with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_STORED) as archive:
        for name in files:
            info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (stat.S_IFREG | 0o644) << 16
            archive.writestr(info, (root / name).read_bytes())


def check(root, output, files):
    with zipfile.ZipFile(output) as archive:
        if archive.namelist() != list(files):
            raise ValueError('Unexpected archive layout')
        for entry in archive.infolist():
            if not stat.S_ISREG(entry.external_attr >> 16):
                raise ValueError('Archive entry is not a regular file')
            if archive.read(entry) != (root / entry.filename).read_bytes():
                raise ValueError('Archive contents differ from validated package')


if __name__ == '__main__':
    action, source, *targets = sys.argv[1:]
    root = pathlib.Path(source)
    if action == 'icon':
        check_png(root)
    elif action in ('pack', 'claude-pack'):
        target, = targets
        pack(root, target, CLAUDE_FILES if action.startswith('claude-') else FILES)
    elif action in ('check', 'claude-check'):
        target, = targets
        check(root, target, CLAUDE_FILES if action.startswith('claude-') else FILES)
    else:
        raise ValueError('Unknown action')
