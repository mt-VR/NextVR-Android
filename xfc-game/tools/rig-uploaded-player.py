#!/usr/bin/env python3
"""Add the XFC humanoid skeleton to a static, T-pose GLB supplied by the owner.

The input mesh and textures are preserved. Vertices are normalized to 1.88 m,
weighted from anatomical regions, and receive native XFC locomotion clips.
Usage: python3 tools/rig-uploaded-player.py input.glb output.glb [frontAxis] [standing|tpose]
"""
import json, math, struct, sys
from pathlib import Path

source, output = map(Path, sys.argv[1:3])
front_axis = sys.argv[3] if len(sys.argv) > 3 else '+Z'
source_pose = sys.argv[4].lower() if len(sys.argv) > 4 else 'standing'
raw = source.read_bytes()
magic, version, total = struct.unpack_from('<III', raw, 0)
assert magic == 0x46546C67 and version == 2
json_len, json_type = struct.unpack_from('<II', raw, 12)
assert json_type == 0x4E4F534A
g = json.loads(raw[20:20 + json_len])
bin_header = 20 + json_len
bin_len, bin_type = struct.unpack_from('<II', raw, bin_header)
assert bin_type == 0x004E4942
buf = bytearray(raw[bin_header + 8:bin_header + 8 + bin_len])

def append_data(data):
    while len(buf) % 4: buf.append(0)
    index = len(g.setdefault('bufferViews', []))
    g['bufferViews'].append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(data)})
    buf.extend(data)
    return index

def accessor(rows, kind='VEC4', component=5126):
    flat = [value for row in rows for value in row]
    fmt = {5126: 'f', 5123: 'H'}[component]
    view = append_data(struct.pack('<' + fmt * len(flat), *flat))
    item = {'bufferView': view, 'componentType': component, 'count': len(rows), 'type': kind}
    if kind in ('VEC3', 'SCALAR'):
        item['min'] = [min(row[i] for row in rows) for i in range(len(rows[0]))]
        item['max'] = [max(row[i] for row in rows) for i in range(len(rows[0]))]
    index = len(g['accessors']); g['accessors'].append(item)
    return index

def read_float_accessor(index):
    item = g['accessors'][index]; view = g['bufferViews'][item['bufferView']]
    assert item['componentType'] == 5126 and item['type'] == 'VEC3'
    offset = view.get('byteOffset', 0) + item.get('byteOffset', 0)
    stride = view.get('byteStride', 12)
    return [list(struct.unpack_from('<fff', buf, offset + i * stride)) for i in range(item['count'])]

mesh_nodes = [(node, g['meshes'][node['mesh']]) for node in g['nodes'] if 'mesh' in node]
positions = []
for _, mesh in mesh_nodes:
    for primitive in mesh['primitives']:
        positions.extend(read_float_accessor(primitive['attributes']['POSITION']))
assert positions
mins = [min(p[i] for p in positions) for i in range(3)]
maxs = [max(p[i] for p in positions) for i in range(3)]
height = maxs[1] - mins[1]
assert height > 1e-6
scale = 1.88 / height
center_x = (mins[0] + maxs[0]) / 2
center_z = (mins[2] + maxs[2]) / 2

def normalized(rows):
    return [[(p[0] - center_x) * scale, (p[1] - mins[1]) * scale, (p[2] - center_z) * scale] for p in rows]

# Bind landmarks in metres. The source assets are both standing T poses.
S = 1.88 / 1.75
landmarks = []
def bone(name, parent, xyz): landmarks.append((name, parent, tuple(v * S for v in xyz)))
bone('Hips', None, (0, 1.00, 0)); bone('Spine', 'Hips', (0, 1.13, 0))
bone('Spine1', 'Spine', (0, 1.27, 0)); bone('Spine2', 'Spine1', (0, 1.41, 0))
bone('Neck', 'Spine2', (0, 1.55, 0)); bone('Head', 'Neck', (0, 1.65, 0))
for side, sign in [('Left', 1), ('Right', -1)]:
    bone(side+'Shoulder', 'Spine2', (sign*.12, 1.47, 0))
    bone(side+'Arm', side+'Shoulder', (sign*.235, 1.435, 0))
    bone(side+'ForeArm', side+'Arm', (sign*.32, 1.245, .005))
    bone(side+'Hand', side+'ForeArm', (sign*.29, 1.015, .045))
    bone(side+'UpLeg', 'Hips', (sign*.105, .99, 0))
    bone(side+'Leg', side+'UpLeg', (sign*.14, .55, 0))
    bone(side+'Foot', side+'Leg', (sign*.155, .13, .005))
    bone(side+'ToeBase', side+'Foot', (sign*.155, .05, .18))
lookup = {name: i for i, (name, _, _) in enumerate(landmarks)}
xyz = {name: point for name, _, point in landmarks}
node_start = len(g['nodes'])
for name, parent, point in landmarks:
    base = xyz[parent] if parent else (0, 0, 0)
    g['nodes'].append({'name': 'mixamorig' + name,
                       'translation': [point[i] - base[i] for i in range(3)], 'children': []})
    if parent:
        g['nodes'][node_start + lookup[parent]]['children'].append(node_start + lookup[name])
inverses = [[1,0,0,0, 0,1,0,0, 0,0,1,0, -p[0],-p[1],-p[2],1] for _,_,p in landmarks]
g['skins'] = [{'name': 'XFC-uploaded-humanoid',
               'joints': list(range(node_start, node_start + len(landmarks))),
               'skeleton': node_start, 'inverseBindMatrices': accessor(inverses, 'MAT4')}]

def smooth(lo, hi, value):
    t = max(0, min(1, (value-lo)/(hi-lo))); return t*t*(3-2*t)
def blend(a, b, t): return {a: 1-t, b: t}
def weights(point):
    # Existing weighting landmarks were authored around a 1.75 m body.
    x, y, z = (v / S for v in point)
    side = 'Left' if x >= 0 else 'Right'; ax = abs(x)
    # No T-pose, altura não separa mãos de pernas. Classifique primeiro pelo
    # alcance lateral; antes disso mãos baixas recebiam peso da coxa e pareciam
    # engrossar/esticar a perna durante a corrida.
    if source_pose == 'tpose' and ax > .20:
        if ax > .78: return {side+'Hand': 1}
        if ax > .64: return blend(side+'ForeArm', side+'Hand', smooth(.64, .78, ax))
        if ax > .39: return blend(side+'Arm', side+'ForeArm', smooth(.39, .58, ax))
        return {side+'Arm': 1}
    if y < 1.035:
        if y < .24: return blend(side+'Foot', side+'Leg', smooth(.13, .24, y))
        if y < .65:
            # A malha Low Poly estilizada precisa de uma dobra curta no joelho;
            # a faixa ampla do humano real fazia a coxa parecer elástica/grossa.
            knee_lo, knee_hi = ((.53, .59) if source_pose == 'tpose' else (.47, .63))
            return blend(side+'Leg', side+'UpLeg', smooth(knee_lo, knee_hi, y))
        return blend(side+'UpLeg', 'Hips', smooth(.88, 1.035, y))
    arm_weight = (1.0 if ax > .21 else 0.0) if y < 1.32 else smooth(.185, .26, ax) * (1-smooth(1.45, 1.52, y))
    if y < 1.08: arm = {side+'Hand': 1}
    elif y < 1.16: arm = blend(side+'Hand', side+'ForeArm', smooth(1.02, 1.12, y))
    elif y < 1.32: arm = blend(side+'ForeArm', side+'Arm', smooth(1.19, 1.31, y))
    else: arm = {side+'Arm': 1}
    if y > 1.60: torso = {'Head': 1}
    elif y > 1.56: torso = blend('Neck', 'Head', smooth(1.56, 1.64, y))
    elif y > 1.48: torso = blend('Spine2', 'Neck', smooth(1.48, 1.56, y))
    elif y > 1.30: torso = blend('Spine1', 'Spine2', smooth(1.30, 1.42, y))
    elif y > 1.13: torso = blend('Spine', 'Spine1', smooth(1.13, 1.29, y))
    else: torso = blend('Hips', 'Spine', smooth(1.02, 1.16, y))
    out = {key: value*(1-arm_weight) for key, value in torso.items()}
    for key, value in arm.items(): out[key] = out.get(key, 0) + value*arm_weight
    return out

def standing_pose(point):
    """Lower T-pose arms into the standing bind used by the XFC controller."""
    if source_pose != 'tpose': return point
    influences = weights(point)
    arm_weight = sum(value for key, value in influences.items()
                     if key.endswith(('Arm', 'ForeArm', 'Hand')))
    if arm_weight < .001: return point
    side = 1 if point[0] >= 0 else -1
    shoulder = [side * .19 * S, 1.47 * S, 0]
    # O braço desce sem ficar colado ao tronco. O antebraço recebe uma segunda
    # dobra curta no cotovelo e avança alguns centímetros, evitando braços retos.
    angle = -side * math.radians(68)
    dx, dy = point[0]-shoulder[0], point[1]-shoulder[1]
    rotated = [shoulder[0] + dx*math.cos(angle)-dy*math.sin(angle),
               shoulder[1] + dx*math.sin(angle)+dy*math.cos(angle), point[2]]
    forearm_weight = sum(value for key, value in influences.items()
                         if key.endswith(('ForeArm', 'Hand')))
    elbow = [side * .50 * S, 1.44 * S, 0]
    ex, ey = elbow[0]-shoulder[0], elbow[1]-shoulder[1]
    elbow = [shoulder[0] + ex*math.cos(angle)-ey*math.sin(angle),
             shoulder[1] + ex*math.sin(angle)+ey*math.cos(angle), 0]
    bend = -side * math.radians(14)
    ex, ey = rotated[0]-elbow[0], rotated[1]-elbow[1]
    bent = [elbow[0] + ex*math.cos(bend)-ey*math.sin(bend),
            elbow[1] + ex*math.sin(bend)+ey*math.cos(bend),
            rotated[2] + .045*forearm_weight]
    rotated = [rotated[i] + (bent[i]-rotated[i])*forearm_weight for i in range(3)]
    amount = min(1, arm_weight)
    return [point[i] + (rotated[i]-point[i])*amount for i in range(3)]

for node, mesh in mesh_nodes:
    node['skin'] = 0
    for primitive in mesh['primitives']:
        attrs = primitive['attributes']
        bind_points = normalized(read_float_accessor(attrs['POSITION']))
        points = [standing_pose(point) for point in bind_points]
        attrs['POSITION'] = accessor(points, 'VEC3')
        joints, influences = [], []
        for point in bind_points:
            items = sorted(weights(point).items(), key=lambda item: -item[1])[:4]
            total_weight = sum(value for _, value in items)
            joints.append([lookup[key] for key, _ in items] + [0] * (4-len(items)))
            influences.append([value/total_weight for _, value in items] + [0] * (4-len(items)))
        attrs['JOINTS_0'] = accessor(joints, component=5123)
        attrs['WEIGHTS_0'] = accessor(influences)

# Skeleton is a second root in the existing scene; source hierarchy/materials stay intact.
scene = g['scenes'][g.get('scene', 0)]
scene.setdefault('nodes', []).append(node_start)
scene.setdefault('extras', {}).update({'frontAxis': front_axis, 'rig': 'xfc-uploaded-v1'})

# Lightweight native clips ensure the assets move immediately in matches.
g['animations'] = []
for clip, duration, amplitude in [('idle', 3.0, 0), ('walk', 1.0, .38), ('run', .66, .72), ('sprint', .54, .82)]:
    frames = 41
    times = accessor([[duration*i/(frames-1)] for i in range(frames)], 'SCALAR')
    tracks = {name: [] for name,_,_ in landmarks}
    for frame in range(frames):
        phase = 2*math.pi*frame/(frames-1); angles = {name: [0,0,0] for name in tracks}
        angles['Spine'][0] = .035 if amplitude else .012*math.sin(phase)
        for side, offset in [('Left', 0), ('Right', math.pi)]:
            swing = math.sin(phase+offset)
            angles[side+'UpLeg'][0] = -amplitude*swing
            angles[side+'Leg'][0] = (.15+max(0,-swing))*(amplitude/.72) if amplitude else .02
            angles[side+'Foot'][0] = -.18*max(0,-swing)*(amplitude/.72) if amplitude else 0
            angles[side+'Arm'][0] = amplitude*.68*swing
            angles[side+'ForeArm'][0] = -.85*(amplitude/.72) if amplitude else -.07
        angles['Spine2'][1] = .08*math.sin(phase)*(amplitude/.72)
        for name, (x, y, z) in angles.items():
            sx,cx=math.sin(x/2),math.cos(x/2); sy,cy=math.sin(y/2),math.cos(y/2)
            tracks[name].append([sx*cy, cx*sy, sx*sy, cx*cy])
    animation = {'name': clip, 'samplers': [], 'channels': []}
    for name, values in tracks.items():
        sampler = len(animation['samplers'])
        animation['samplers'].append({'input': times, 'output': accessor(values), 'interpolation': 'LINEAR'})
        animation['channels'].append({'sampler': sampler,
                                      'target': {'node': node_start+lookup[name], 'path': 'rotation'}})
    g['animations'].append(animation)

g.setdefault('asset', {}).setdefault('extras', {}).update({
    'adaptation': 'XFC regional skin binding, scale normalization and native locomotion clips',
    'sourceFile': source.name, 'frontAxis': front_axis, 'sourcePose': source_pose
})
g['buffers'] = [{'byteLength': len(buf)}]
json_bytes = json.dumps(g, separators=(',', ':')).encode()
json_bytes += b' ' * ((-len(json_bytes)) % 4)
buf += b'\0' * ((-len(buf)) % 4)
total = 28 + len(json_bytes) + len(buf)
out = struct.pack('<III', 0x46546C67, 2, total)
out += struct.pack('<II', len(json_bytes), 0x4E4F534A) + json_bytes
out += struct.pack('<II', len(buf), 0x004E4942) + buf
output.write_bytes(out)
print(f'{output}: {len(out)} bytes, {len(positions)} vertices, normalized to 1.88 m')
