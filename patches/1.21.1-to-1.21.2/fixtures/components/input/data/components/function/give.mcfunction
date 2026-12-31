give @s stick[food={nutrition:4,saturation:2.5,can_always_eat:true,eat_seconds:0.5,effects:[{effect:{id:"minecraft:speed",duration:100},probability:0.5}],using_converts_to:{id:"minecraft:bowl"}}] 3
give @s bread[!food]
give @s paper[fire_resistant={},custom_name='"Fire Proof"']
give @s chest[container=[{slot:0,item:{id:"minecraft:apple",count:1,components:{"minecraft:food":{nutrition:1,saturation:1.0}}}}]]
setblock ~ ~ ~ campfire[facing=north]{Items:[]}
