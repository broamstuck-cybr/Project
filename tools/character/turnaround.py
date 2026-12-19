"""Render four evaluated views together in one orthographic exposure."""
for s, side in [(1, "R"), (-1, "L")]:
    arm = rig.pose.bones["J_Bip_" + side + "_UpperArm"]
    pivot = Matrix.Translation(arm.head)
    arm.matrix = pivot @ Matrix.Rotation(s * 1.29, 4, "Y") @ pivot.inverted() @ arm.matrix
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
for obj in list(scene.objects):
    if obj.type != "MESH":
        continue
    original = obj.evaluated_get(deps)
    for i, angle in enumerate([0, 0.78, pi, -0.14]):
        data = bpy.data.meshes.new_from_object(original)
        copy = bpy.data.objects.new("View", data)
        scene.collection.objects.link(copy)
        scale = 3.18 if i == 3 else 1
        center = (i-1.5)*0.86
        if not jade and i < 3:
            # Keep the wide bell silhouettes inside their own panels.
            center = -1.33 + .875*i
            scale = .81
        data.transform(Matrix.Translation((center,0,0.9)) @ Matrix.Scale(scale,4)
                       @ Matrix.Rotation(angle,4,"Z") @ Matrix.Translation((0,0,-1.56 if i==3 else -0.9))
                       @ obj.matrix_world)
        if i == 3:
            bm = bmesh.new()
            bm.from_mesh(data)
            bmesh.ops.bisect_plane(bm, geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
                                   plane_co=(0.86,0,0),plane_no=(1,0,0),clear_inner=True)
            bm.to_mesh(data)
            bm.free()
    obj.hide_render = True

scene.world = bpy.data.worlds.new("Dusk")
scene.world.color = (0.105,0.144,0.205)
for loc, energy, color in [((-2,-4,4),390,(1,0.91,0.8)),((3,-3,2),250,(0.8,0.92,1)),
                            ((0,2,3),430,(0.72,0.91,1))]:
    bpy.ops.object.light_add(type="AREA",location=loc)
    light = bpy.context.object
    light.rotation_euler = (V((0,0,1))-light.location).to_track_quat("-Z","Y").to_euler()
    light.data.energy = energy
    light.data.color = color
    light.data.size = 4
bpy.ops.object.camera_add(location=(0,-6,0.9),rotation=(pi/2,0,0))
cam = scene.camera = bpy.context.object
cam.data.type = "ORTHO"
cam.data.ortho_scale = 3.44 if jade else 3.54
scene.render.engine = "CYCLES"
scene.cycles.samples = 4
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 3
scene.render.resolution_x = 1280 if not jade else 1024
scene.render.resolution_y = 720 if not jade else 576
scene.render.resolution_percentage = 100
shots = root / (".cache/astra-v2" if jade else ".cache/astra-v3")
shots.mkdir(parents=True,exist_ok=True)
scene.render.filepath = str(shots / (("lyra" if jade else "roxie-aaa")+"-turnaround.png"))
bpy.ops.render.render(write_still=True)
