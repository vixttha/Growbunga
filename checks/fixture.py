"""Generate a tiny synthetic six-joint GLB on stdout for import checks."""
import json
import struct
import sys

binary = bytearray()
views = []
accessors = []


def add(values, fmt, kind, component, count):
    start = len(binary)
    binary.extend(struct.pack("<" + fmt * len(values), *values))
    views.append(dict(buffer=0, byteOffset=start, byteLength=len(binary) - start))
    accessors.append(dict(bufferView=len(views) - 1, componentType=component, count=count, type=kind))
    return len(accessors) - 1


parts = [
    ("Body", 0, .6, .64, .72),
    ("LeftArm", .44, 1.13, .2, .56),
    ("RightArm", -.44, 1.13, .2, .56),
    ("LeftLeg", .18, .6, .22, .6),
    ("RightLeg", -.18, .6, .22, .6),
    ("Neck", 0, 1.32, .56, .52),
]
corners = [
    (-1, 0, -1), (1, 0, -1), (1, 1, -1), (-1, 1, -1),
    (-1, 0, 1), (1, 0, 1), (1, 1, 1), (-1, 1, 1),
]
triangles = [
    0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7, 0, 4, 7, 0, 7, 3,
    1, 2, 6, 1, 6, 5, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2,
]
positions, joints, weights, indices, matrices = [], [], [], [], []
nodes = [dict(name="Root", children=list(range(1, 8))), dict(mesh=0, skin=0)]
for k, (name, x, y, width, height) in enumerate(parts):
    nodes.append(dict(name=name, translation=[x, y, 0], children=[8 + k]))
    matrices.extend([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, 0, 1])
    for a, c, d in corners:
        positions.extend([x + a * width / 2, y + c * height * (1 if k in (0, 5) else -1), d * .15])
        joints.extend([k, 0, 0, 0])
        weights.extend([1, 0, 0, 0])
    indices.extend(i + 8 * k for i in triangles)
for k in range(6):
    nodes.append(dict(translation=[0, .5 if k in (0, 5) else -.5, 0]))

p = add(positions, "f", "VEC3", 5126, len(positions) // 3)
accessors[p].update(min=[-.54, 0, -.15], max=[.54, 1.84, .15])
j = add(joints, "B", "VEC4", 5121, len(joints) // 4)
w = add(weights, "f", "VEC4", 5126, len(weights) // 4)
i = add(indices, "H", "SCALAR", 5123, len(indices))
m = add(matrices, "f", "MAT4", 5126, 6)
primitive = dict(attributes=dict(POSITION=p, JOINTS_0=j, WEIGHTS_0=w), indices=i, material=0)
data = dict(
    asset={"version": "2.0"}, scene=0, scenes=[dict(nodes=[0])], nodes=nodes,
    meshes=[dict(primitives=[primitive])],
    skins=[dict(joints=list(range(2, 8)), inverseBindMatrices=m)],
    materials=[dict(doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[.2, 1, .35, 1], metallicFactor=0))],
    buffers=[dict(byteLength=len(binary))], bufferViews=views, accessors=accessors,
)
if len(sys.argv) > 1 and sys.argv[1] == "external":
    data["images"] = [{"uri": "missing.png"}]
if len(sys.argv) > 1 and sys.argv[1] == "missing":
    nodes[7]["name"] = "Unknown"
payload = json.dumps(data).encode()
payload += b" " * (-len(payload) % 4)
sys.stdout.buffer.write(
    struct.pack("<III", 0x46546C67, 2, 28 + len(payload) + len(binary))
    + struct.pack("<II", len(payload), 0x4E4F534A) + payload
    + struct.pack("<II", len(binary), 0x004E4942) + binary
)
