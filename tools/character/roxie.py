"""Run in a fresh Blender process with blender -b -P tools/character/roxie.py.
Source anatomy and face: pixiv HairSample Female (CC0), packed by pack-companions.mjs.
"""

import bpy, bmesh, shutil, sys
from pathlib import Path
from math import sin, cos, pi, tau
from mathutils import Vector as V, Matrix

root = Path(__file__).resolve().parents[2]
kit = root / "src/hub/kit"
shots = root / ".cache/astra-shots"
shots.mkdir(parents=True, exist_ok=True)
base = root / ".cache/hairsample.glb"
shutil.copyfile(kit / "Yuna.vrm", base)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(base))
scene = bpy.context.scene
rig = next(o for o in scene.objects if o.type == "ARMATURE")
face, body, hair = [bpy.data.objects[k] for k in ("Face", "Body", "Hair001")]
face.data.shape_keys.key_blocks["target_1"].name = "Blink"
for m in face.data.materials:
    m["sanctuarySurface"] = "eye" if "Eye" in m.name else "skin"
    if "Iris" in m.name:
        import numpy as np

        img = next(
            n.image
            for n in m.node_tree.nodes
            if n.type == "TEX_IMAGE" and "EyeIris" in n.image.name
        )
        pix = np.array(img.pixels[:], dtype="f").reshape((-1, 4))
        light = pix[:, :3].max(axis=1) ** 0.71
        pix[:, :3] = np.stack(
            [light**0.73, light**1.16 * 0.81, light**1.4 * 0.35], axis=1
        )
        new = bpy.data.images.new("Honey", *img.size, alpha=True)
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image == img:
                n.image = new
        img = new
        img.pixels.foreach_set(pix.ravel())
        img.pack()
for side in "LR":
    rig.data.bones["J_Adj_" + side + "_FaceEye"].name = "Eye" + side


def mat(name, tag, color, rough=0.42, metal=0):
    m = bpy.data.materials.new(name)
    m["sanctuarySurface"] = tag
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF").inputs
    p["Base Color"].default_value = (*color[:3], 1)
    p["Metallic"].default_value = metal
    p["Roughness"].default_value = rough
    if len(color) == 4:
        p["Alpha"].default_value = color[3]
        m.surface_render_method = "BLENDED"
    return m


skin = mat("Porcelain", "skin", (1, 0.675, 0.545))
blue = mat("Midnight", "satin", (0.018, 0.032, 0.112))
trim = mat("Lapis", "satin", (0.04, 0.113, 0.32))
gold = mat("Sun filigree", "brass", (0.99, 0.57, 0.166), 0.27, 0.72)
sole = mat("Indigo sandals", "leather", (0.035, 0.021, 0.075))
silk = mat("Seafoam chiffon", "cloth", (0.19, 0.59, 0.93, 0.56))
mist = mat("Ivory chiffon", "cloth", (1, 0.895, 0.69, 0.46))
pearl = mat("Moonlight", "hair", (0.96, 0.858, 0.765))
ash = mat("Pearl shadow", "hair", (0.71, 0.606, 0.603))
for i in range(len(hair.data.materials)):
    hair.data.materials[i] = pearl
bm = bmesh.new()
bm.from_mesh(hair.data)
bmesh.ops.delete(
    bm, geom=[f for f in bm.faces if f.material_index == 1], context="FACES"
)
pending = set(bm.verts)
while pending:
    strand = [pending.pop()]
    for vertex in strand:
        for edge in vertex.link_edges:
            other = edge.other_vert(vertex)
            if other in pending:
                pending.remove(other)
                strand.append(other)
    if max(v.co.z for v in strand) > 1.65:
        bmesh.ops.delete(bm, geom=strand, context="VERTS")
for v in bm.verts:
    x, y, z = v.co
    t = min(1, max(0, (abs(x) - 0.101) * 20))
    v.co.x *= 1 - 0.26 * t
    v.co.z -= t * max(0, 1.56 - z) * 0.56
    v.co.y -= t * 0.049
bm.to_mesh(hair.data)
bm.free()
# Tailor the neckline and hem on the weighted surface so the seams deform with the body.
bm = bmesh.new()
bm.from_mesh(body.data)
bmesh.ops.delete(
    bm, geom=[f for f in bm.faces if f.material_index == 1], context="FACES"
)


def style(x, y, z):
    # Curved bodice and dipped waist.
    if abs(x) > 0.154:
        return 0
    if 1.08 < z < 1.31:
        return max(0, 1 - abs(z - 1.22) / 0.124) * (0.04 * abs(sin(23 * x)) - 0.024)
    if 0.69 < z < 1.07:
        return 0.032 * min(1, abs(x) * 8) * min(1, (1.07 - z) / 0.1, (z - 0.69) / 0.11)
    return 0


for v in bm.verts:
    v.co.z -= style(*v.co)
for z in [0.802, 0.812, 0.827, 0.971, 0.984, 1.145, 1.155, 1.169, 1.255, 1.266]:
    bmesh.ops.bisect_plane(
        bm,
        geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
        plane_co=(0, 0, z),
        plane_no=(0, 0, 1),
        dist=0.00001,
    )
body.data.materials.clear()
for m in (skin, blue, trim, gold, sole):
    body.data.materials.append(m)
for f in bm.faces:
    x, y, z = f.calc_center_median()
    if f.material_index == 2:
        f.material_index = 4
    elif abs(x) < 0.157 and 0.802 < z < 0.984:
        f.material_index = 3 if z < 0.812 or z > 0.971 else 2 if z < 0.827 else 1
    elif abs(x) < 0.141 and 1.145 < z < 1.266:
        f.material_index = 3 if z < 1.155 or z > 1.255 else 2 if z < 1.169 else 1
    else:
        f.material_index = 0
    f.smooth = True
for v in bm.verts:
    x, y, z = v.co
    for _ in range(5):
        v.co.z = z + style(x, y, v.co.z)
bm.to_mesh(body.data)
bm.free()
bpy.ops.import_scene.gltf(filepath=str(kit / "Astrolabe.glb"))
parts = {o.name: o for o in bpy.context.selected_objects}
head = "J_Bip_C_Head"
hips = "J_Bip_C_Hips"
chest = "J_Bip_C_UpperChest"


def bind(o):
    o.parent = rig
    o.modifiers.new("Skin", "ARMATURE").object = rig


def jewel(name, pos, bone, scale=1, angle=0):
    src = parts[name]
    o = bpy.data.objects.new(name + " fitted", src.data.copy())
    scene.collection.objects.link(o)
    o.data.transform(
        Matrix.Translation(pos)
        @ Matrix.Rotation(angle, 4, "Z")
        @ Matrix.Diagonal((scale, scale, scale, 1))
    )
    o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))), 1, "REPLACE")
    bind(o)
    return o


jewel("Lunette", (0, -0.012, 1.54), head, 0.955, pi)
jewel("Evenstar", (0, 0.144, 1.2), chest, 1.45, pi)
jewel("Evenstar", (0, 0.113, 0.967), hips, 1.12, pi)
for s, side in [(1, "R"), (-1, "L")]:
    jewel("Evenstar", (s * 0.103, 0.045, 1.463), head, 0.83, pi)
    jewel("Evenstar", (s * 0.081, 0.101, 1.516), head, 0.54, pi)
    jewel(
        "Talon_" + side, (s * 0.077, -0.045, 0.144), "J_Bip_" + side + "_Foot", 0.78, pi
    )
for o in parts.values():
    bpy.data.objects.remove(o, do_unlink=True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")


def chain(prefix, pts, parent):
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        bone = rig.data.edit_bones.new(prefix + str(i))
        bone.head = a
        bone.tail = b
        bone.parent = rig.data.edit_bones[parent]
        parent = bone.name


for s in [-1, 1]:
    chain(
        "HairWave%d_" % s,
        [
            (s * (0.056 + 0.06 * i / 5), -0.117 - 0.086 * i / 5, 1.52 - 0.115 * i)
            for i in range(6)
        ],
        head,
    )
    chain(
        "Silk%d_" % s,
        [
            (s * (0.146 + 0.112 * i / 5), -0.045 - 0.127 * i / 5, 0.973 - 0.126 * i)
            for i in range(6)
        ],
        hips,
    )
bpy.ops.object.mode_set(mode="OBJECT")


def socket(name, bone, pos):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o["sanctuarySocket"] = name
    o.parent = rig
    o.parent_type = "BONE"
    o.parent_bone = bone
    bpy.context.view_layer.update()
    o.matrix_world = Matrix.Translation(pos)


socket("grip", "J_Bip_R_Hand", (0.589, 0.018, 1.273))
socket("quiver", chest, (-0.07, -0.109, 1.24))
verts = []
faces = []
materials = []
indices = []
weights = []


def surface(rows, m, bone, loop=True):
    if m not in materials:
        materials.append(m)
    n = len(rows[0])
    for i, row in enumerate(rows):
        k = len(verts)
        verts.extend(row)
        weights.extend([bone(i / (len(rows) - 1)) if callable(bone) else {bone: 1}] * n)
        if i:
            for j in range(n if loop else n - 1):
                a = k + j
                b = k + (j + 1) % n
                faces.append((a - n, b - n, b, a))
                indices.append(materials.index(m))


def cable(path, r, bone, m=gold, n=4):
    if isinstance(bone, str) and bone != head and "UpperLeg" not in bone:
        fitted = []
        for p in path:
            found, q, normal, _ = body.closest_point_on_mesh(V(p))
            fitted.append(
                q + normal * r * 0.62 if found and (V(p) - q).length < 0.026 else p
            )
        path = fitted
    rows = []
    for i, p in enumerate(path):
        d = (V(path[min(i + 1, len(path) - 1)]) - V(path[max(0, i - 1)])).normalized()
        if not i:
            u = d.orthogonal()
        v = d.cross(u).normalized()
        u = v.cross(d)
        rows.append(
            [V(p) + r * (u * cos(j * tau / n) + v * sin(j * tau / n)) for j in range(n)]
        )
    surface(rows, m, bone)


def chain_weights(prefix, t):
    a = min(4, t * 5)
    i = min(3, int(a))
    return {prefix + str(i): 1 - a + i, prefix + str(i + 1): a - i}


def steps(n):
    return [i / n for i in range(n + 1)]


for s, side in [(1, "R"), (-1, "L")]:
    braid = lambda t: chain_weights("HairWave%d_" % s, t)
    drape = lambda t: chain_weights("Silk%d_" % s, t)
    # Face-framing locks sweep over each shoulder.
    for i in range(2):
        rows = []
        for t in steps(19):
            x = s * (0.092 + 0.016 * i + 0.026 * sin(6 * t) + 0.019 * t)
            y = 0.037 + 0.078 * t - 0.011 * i
            z = 1.537 - t * (0.257 - 0.044 * i)
            w = 0.014 * (1 - t**3) + 0.0004
            rows.append(
                [
                    (x + w * cos(j * tau / 7), y + w * 0.61 * sin(j * tau / 7), z)
                    for j in reversed(range(7))
                ]
            )
        surface(rows, pearl, head)
    # A fan of tapering S curves, with staggered tips and a second layer of flyaways.
    for i in range(11):
        rows = []
        for t in steps(23):
            a = i * 2.4
            length = 0.505 + 0.066 * sin(a)
            x = s * (
                (0.005 + 0.111 * i / 10) * (0.64 + 0.75 * t)
                + 0.024 * sin(t * 11 + a * 0.24) * t
                + 0.041 * t * t
            )
            y = -0.081 - 0.047 * sin(t * pi * 0.88) - 0.04 * t + 0.019 * sin(a + 9 * t)
            z = 1.525 - length * t
            w = (0.036 if i < 8 else 0.019) * (0.025 + (1 - t**3) ** 0.82)
            rows.append(
                [
                    (
                        x + w * cos(j * tau / 8),
                        y + 0.61 * w * sin(j * tau / 8),
                        z + 0.27 * w * cos(j * tau / 8),
                    )
                    for j in reversed(range(8))
                ]
            )
        surface(rows, ash if i % 4 == 2 else pearl, braid)
    for layer in range(3):
        rows = []
        for t in steps(24):
            row = []
            for u in steps(10):
                x = s * (
                    0.121
                    + 0.112 * t
                    + 0.05 * sin(t * pi)
                    + (0.04 + 0.107 * sin(2.6 * t)) * (u - 0.5)
                    + 0.023 * layer * t
                )
                y = (
                    -0.026
                    - 0.167 * t
                    - 0.048 * sin(t * pi)
                    + 0.025 * cos(9 * u + 6 * t)
                    + layer * 0.023
                )
                z = 0.976 - (0.637 - 0.101 * layer) * t + 0.095 * u * t
                row.append((x, y, z))
            rows.append(row if s == 1 else row[::-1])
        surface(rows, [blue, silk, mist][layer], drape, False)
        for j in [0, -1]:
            cable([row[j] for row in rows], 0.0019, drape, n=4)
    for x, r, part in [
        (0.201, 0.041, "UpperArm"),
        (0.214, 0.04, "UpperArm"),
        (0.49, 0.025, "LowerArm"),
        (0.513, 0.024, "LowerArm"),
    ]:
        cable(
            [
                (
                    s * x,
                    (0.011 if x > 0.4 else -0.003) + r * cos(t * tau),
                    1.3 + r * sin(t * tau),
                )
                for t in steps(24)
            ],
            0.004,
            "J_Bip_" + side + "_" + part,
        )
    for h, r in [(0.159, 0.044), (0.184, 0.041), (0.195, 0.039)]:
        cable(
            [
                (s * 0.047 + r * 0.84 * cos(t * tau), -0.029 + r * sin(t * tau), h)
                for t in steps(22)
            ],
            0.003,
            "J_Bip_" + side + "_LowerLeg",
        )
    for a in [0, pi]:
        cable(
            [
                (
                    s * 0.047 + 0.035 * cos(a + 4 * t),
                    -0.025 + 0.049 * sin(a + 4 * t),
                    0.088 + 0.082 * t,
                )
                for t in steps(16)
            ],
            0.005,
            "J_Bip_" + side + "_Foot",
            blue,
        )
    for h in [0.734, 0.75]:
        if s == 1:
            cable(
                [
                    (
                        0.069 + 0.069 * cos(t * tau),
                        0.002 + 0.074 * sin(t * tau),
                        h + 0.009 * sin(t * tau),
                    )
                    for t in steps(32)
                ],
                0.003,
                "J_Bip_R_UpperLeg",
            )
    cable(
        [
            (
                s * 0.149 * sin(t * pi),
                0.009 + 0.098 * cos(t * pi),
                0.938 + 0.067 * sin(pi * t),
            )
            for t in steps(36)
        ],
        0.004,
        hips,
    )
    cable(
        [(s * 0.039 * t, 0.142 - 0.099 * t, 1.213 + 0.13 * t) for t in steps(14)],
        0.003,
        chest,
    )
    cable(
        [
            (
                s * (0.061 + 0.033 * sin(t * pi)),
                0.123 - 0.185 * t,
                1.249 + 0.093 * sin(t * pi),
            )
            for t in steps(20)
        ],
        0.005,
        chest,
        blue,
    )
    for z in [1.156, 1.165]:
        cable(
            [
                (
                    s * 0.115 * sin(pi * t),
                    0.04 + 0.09 * cos(pi * t),
                    z + 0.031 * (1 - sin(pi * t)),
                )
                for t in steps(30)
            ],
            0.0025,
            chest,
        )
    for h in [0.946, 0.958]:
        cable(
            [
                (
                    s * 0.146 * sin(t * pi),
                    0.007 + 0.096 * cos(t * pi),
                    h + 0.064 * sin(pi * t),
                )
                for t in steps(32)
            ],
            0.0016,
            hips,
        )
    for t0 in [0.0, 0.5]:
        cable(
            [
                (
                    s * (0.008 + 0.044 * t),
                    0.145 - 0.016 * t,
                    1.203 + 0.014 * sin(t * tau + t0 * pi) - 0.028 * t,
                )
                for t in steps(15)
            ],
            0.0026,
            chest,
        )
    cable(
        [
            (s * (0.041 + 0.03 * sin(t * tau)), 0.052 + 0.064 * t, 1.342 - 0.074 * t)
            for t in steps(22)
        ],
        0.0025,
        chest,
    )
for h in [1.338, 1.357]:
    cable(
        [(0.045 * sin(t * tau), -0.009 + 0.055 * cos(t * tau), h) for t in steps(28)],
        0.004,
        "J_Bip_C_Neck",
    )
mesh = bpy.data.meshes.new("Vesper")
mesh.from_pydata(verts, [], faces)
o = bpy.data.objects.new("Vesper", mesh)
scene.collection.objects.link(o)
for m in materials:
    mesh.materials.append(m)
for p, i in zip(mesh.polygons, indices):
    p.material_index = i
    p.use_smooth = True
for i, w in enumerate(weights):
    for name, value in w.items():
        if value > 0:
            (o.vertex_groups.get(name) or o.vertex_groups.new(name=name)).add(
                [i], value, "REPLACE"
            )
bind(o)
bpy.ops.object.select_all(action="DESELECT")
for obj in scene.objects:
    if obj.parent == rig and obj.type == "MESH" and obj not in (face, hair, body):
        obj.select_set(True)
bpy.context.view_layer.objects.active = o
bpy.ops.object.join()
rig.rotation_mode = "XYZ"
rig.rotation_euler.z = pi
rig.scale = (1.8 / max(v.co.z for v in hair.data.vertices),) * 3
bpy.context.view_layer.update()
out = root / "public/models/characters/Roxie.glb"
out.parent.mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_extras=True,
    export_animations=False,
    export_yup=True,
    export_morph_normal=False,
)
if "--turnaround" in sys.argv:
    for s, side in [(1, "R"), (-1, "L")]:
        arm = rig.pose.bones["J_Bip_" + side + "_UpperArm"]
        pivot = Matrix.Translation(arm.head)
        arm.matrix = (
            pivot @ Matrix.Rotation(s * 1.27, 4, "Y") @ pivot.inverted() @ arm.matrix
        )
    scene.world = bpy.data.worlds.new("Dusk")
    scene.world.color = (0.085, 0.113, 0.19)

    def point(o, loc):
        o.location = loc
        o.rotation_euler = (
            (V((0, 0, 0.93)) - o.location).to_track_quat("-Z", "Y").to_euler()
        )

    for loc, w, col in [
        ((-2, -3, 3), 220, (1, 0.89, 0.76)),
        ((2, -2, 2), 110, (0.8, 0.9, 1)),
        ((1, 2, 3), 330, (0.63, 0.81, 1)),
    ]:
        bpy.ops.object.light_add(type="AREA")
        l = bpy.context.object
        point(l, loc)
        l.data.energy = w
        l.data.color = col
        l.data.size = 2
    bpy.ops.object.camera_add()
    cam = scene.camera = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 2.02
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 5
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 800
    scene.render.resolution_y = 1280
    scene.render.resolution_percentage = 100
    for deg in [0, 45, 90, 180]:
        a = deg * pi / 180
        point(cam, (4 * sin(a), -4 * cos(a), 0.93))
        scene.render.filepath = str(shots / f"blender-{deg:03}.png")
        bpy.ops.render.render(write_still=True)
