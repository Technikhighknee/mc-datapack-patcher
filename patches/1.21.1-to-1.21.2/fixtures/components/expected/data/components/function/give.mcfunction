give @s stick[food={nutrition:4,saturation:2.5,can_always_eat:true},minecraft:consumable={consume_seconds:0.5,on_consume_effects:[{type:"minecraft:apply_effects",effects:[{id:"minecraft:speed",duration:100}],probability:0.5}]},minecraft:use_remainder={id:"minecraft:bowl"}] 3
give @s bread[!food,!minecraft:consumable]
give @s paper[minecraft:damage_resistant={types:"#minecraft:is_fire"},custom_name='"Fire Proof"']
give @s chest[container=[{slot:0,item:{id:"minecraft:apple",count:1,components:{"minecraft:food":{nutrition:1,saturation:1.0},"minecraft:consumable":{}}}}]]
setblock ~ ~ ~ campfire[facing=north]{Items:[]}
