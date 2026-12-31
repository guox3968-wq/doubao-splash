"""Bake the fabric's local deflection field with Blender 4.5.3's cloth solver.
Execute with Python 3.11 + bpy, or from Blender using --python.
The output is a sampled height field, independent of the camera and the key poses.
"""
from pathlib import Path
from math import sin, cos, pi
from base64 import b64encode
import json
import os
import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
N, M, FPS, FRAMES = 82, 19, 24, 210
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_end = FRAMES
scene.render.fps = FPS
scene.gravity = (0, 0, -1.2)
# The centre seam follows the controlled movement. The hems respond independently.
rest = []
for i in range(N + 1):
    for j in range(M + 1):
        x, v = i / N, j / M - 0.5
        rest.append((8*x-4, v*1.5, .045*sin(x*21+v*6)+.021*cos(v*17.-3*x)))
faces = []
for i in range(N):
    for j in range(M):
        a = i*(M+1)+j
        faces.append((a, a+M+1, a+M+2, a+1))
mesh = bpy.data.meshes.new('Warp and weft')
mesh.from_pydata(rest, [], faces)
mesh.update()
obj = bpy.data.objects.new('Scarlet | cloth movement source', mesh)
scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
mat = bpy.data.materials.new('Vermilion satin')
mat.diffuse_color = (.66,.012,.019,1)
mat.metallic = 0.05
mat.roughness = .31
obj.data.materials.append(mat)
for poly in mesh.polygons:
    poly.use_smooth = True
vg = obj.vertex_groups.new(name='Centre seam')
for i in range(N+1):
    for j in (M//2, M//2+1):
        vg.add([i*(M+1)+j], 1.0, 'REPLACE')
obj.shape_key_add(name='Basis')
for k in range(2):
    key = obj.shape_key_add(name=['Heave','Roll'][k])
    key.slider_min = -1
    for idx, (x,y,z) in enumerate(rest):
        key.data[idx].co = (x, y, z + (.138 + .36*y)*sin(x*2.21+k*pi/2))
    for f in range(1,FRAMES+4,3):
        key.value = sin((f-1)*.173-k*pi/2)
        key.keyframe_insert(data_path='value',frame=f)
cloth = obj.modifiers.new('Silk | free edges','CLOTH')
settings = cloth.settings
settings.quality = 6
settings.mass = .10
settings.tension_stiffness = 24
settings.compression_stiffness = 21
settings.shear_stiffness = 8
settings.bending_stiffness = .30
settings.air_damping = 2.0
settings.vertex_group_mass = vg.name
settings.pin_stiffness = 1.
cloth.collision_settings.use_collision = False
cloth.point_cache.frame_start = 1
cloth.point_cache.frame_end = FRAMES
bpy.ops.object.effector_add(type='TURBULENCE',location=(0,-1,.2))
air=bpy.context.object
air.name='Crossflow'
air.field.strength=1.5
air.field.size=1.74
air.field.noise=.08
scene.frame_set(1)
target=os.environ.get('SILK_BLEND')
if target:
    # Use the project folder instead of embedding a workstation's home directory.
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == 'FILE_BROWSER' and space.params:
                    space.params.directory=b'/'*256  # Clear unused bytes in Blender's fixed-size field.
                    space.params.directory=b'//'
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(target).resolve()))
out=[]
for f in range(1,FRAMES+1):
    scene.frame_set(f)
    evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    coords=np.empty(len(rest)*3,dtype=np.float32)
    evaluated.data.vertices.foreach_get('co',coords)
    z=coords.reshape(N+1,M+1,3)[:,:,2]
    relative=z-z[:,M//2:M//2+2].mean(axis=1)[:,None]
    out.append(relative.copy())
    if f%50==0:print(f,'peak',float(abs(relative).max()),flush=True)
data=np.array(out)
assert np.isfinite(data).all() and .004<data.std()<1.1, 'Check simulation stability'
# Encode 8-bit signed displacements as a browser-readable table, without file fetches.
unit=max(.01,float(abs(data).max()))/126
encoded=np.clip(np.rint(data/unit)+128,0,255).astype('uint8')
meta=dict(cols=M+1,rows=N+1,fps=FPS,frames=FRAMES,unit=unit,version=bpy.app.version_string)
text='// Blender cloth: scripts/bake_cloth.py\nglobalThis.DrapeData='+json.dumps(meta,separators=(',',':'))+';\n'
text+="DrapeData.raw=Uint8Array.from(atob('"+b64encode(encoded.tobytes()).decode("ascii")+"'), x=>x.charCodeAt(0));\n"
(ROOT/'assets'/'drape.js').write_text(text,encoding='utf-8')
print('Baked',meta,'RMS',float(data.std()),'per step',float(np.diff(data,axis=0).std()))
