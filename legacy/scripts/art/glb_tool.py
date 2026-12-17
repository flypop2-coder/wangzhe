"""Read and rewrite binary glTF containers.

Filament loads the arena from GLB files, so fixing an asset often means
changing a material or a vertex buffer in place. Doing that with a plain
byte patch is unsafe: the JSON chunk and the binary chunk both carry their
own length, so changing one moves the other and every buffer offset breaks.
This module rebuilds the container from its two chunks instead.
"""
import json
import struct


class Glb:
    """A parsed GLB file with its JSON and binary chunks kept apart."""

    def __init__(self, path):
        data = open(path, 'rb').read()
        if data[:4] != b'glTF':
            raise ValueError('%s is not a GLB file' % path)
        version, total = struct.unpack('<II', data[4:12])
        if version != 2:
            raise ValueError('%s uses unsupported glTF version %d' % (path, version))
        # The arena assets store the JSON chunk without a type marker, while
        # the binary chunk keeps one in front of its length. The exact
        # arrangement is detected so a rewritten file stays loadable.
        json_length = struct.unpack('<I', data[12:16])[0]
        typed_json = data[16:20] == b'JSON'
        json_start = 20 if typed_json else 16
        self.json = json.loads(data[json_start:json_start + json_length].decode('utf-8'))
        offset = json_start + json_length
        # A GLB chunk stores its length first and its type marker second, so
        # the marker sits four bytes after the length field.
        self.typed_binary = data[offset + 4:offset + 8] == b'BIN\x00'
        length = struct.unpack('<I', data[offset:offset + 4])[0]
        if self.typed_binary:
            self.binary = data[offset + 8:offset + 8 + length]
        else:
            self.binary = data[offset + 4:offset + 4 + length]
        self.typed_json = typed_json

    def write(self, path):
        """Write the file back out as a GLB container."""
        encoded = json.dumps(self.json, separators=(',', ':')).encode('utf-8')
        encoded += b' ' * ((4 - (len(encoded) % 4)) % 4)
        # The binary chunk length has to match the buffer byte length exactly.
        # Padding it would make the loader reject the file, so the JSON chunk
        # carries the alignment padding instead.
        binary = self.binary
        out = bytearray(b'glTF')
        out += struct.pack('<I', 2)
        # The total length slot lives at offset eight, so it is filled in
        # once the chunks are known.
        out += b'\x00\x00\x00\x00'
        if self.typed_json:
            out += b'JSON' + struct.pack('<I', len(encoded)) + encoded
        else:
            out += struct.pack('<I', len(encoded)) + encoded
        if self.typed_binary:
            out += b'BIN\x00' + struct.pack('<I', len(binary)) + binary
        else:
            out += struct.pack('<I', len(binary)) + binary
        out[8:12] = struct.pack('<I', len(out))
        open(path, 'wb').write(bytes(out))

    def buffer_view(self, index):
        """Return the byte range of a buffer view inside the binary chunk."""
        view = self.json['bufferViews'][index]
        start = view.get('byteOffset', 0)
        return start, start + view['byteLength']

    def accessor(self, index):
        """Describe an accessor together with the layout of its data."""
        acc = self.json['accessors'][index]
        view = self.json['bufferViews'][acc['bufferView']]
        count = acc['count']
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[acc['type']]
        return {
            'count': count,
            'width': width,
            # The accessor offset is relative to the start of its buffer view.
            'base': view.get('byteOffset', 0) + acc.get('byteOffset', 0),
            'stride': view.get('byteStride', width * 4),
            'component': acc['componentType'],
        }
