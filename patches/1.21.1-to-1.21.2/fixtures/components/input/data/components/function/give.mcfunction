give @s stick[food={nutrition:4,saturation:2.5,can_always_eat:true,eat_seconds:0.5,effects:[{effect:{id:"minecraft:speed",duration:100},probability:0.5}],using_converts_to:{id:"minecraft:bowl"}}] 3
give @s bread[!food]
give @s paper[fire_resistant={},custom_name='"Fire Proof"']
give @s chest[container=[{slot:0,item:{id:"minecraft:apple",count:1,components:{"minecraft:food":{nutrition:1,saturation:1.0}}}}]]
setblock ~ ~ ~ campfire[facing=north]{Items:[]}
give @s goat_horn[instrument={sound_event:"entity.cow.ambient",use_duration:30,range:16.0f}]
give @s goat_horn[instrument="minecraft:ponder_goat_horn"]
loot give @s loot minecraft:empty
loot spawn ~ ~ ~ fish empty ~ ~ ~
loot give @s loot components:empty
give @s chest[lock="Key"]
give @s apple[!fire_resistant]
clear @s *[food={nutrition:1,saturation:1,eat_seconds:0.5f},damage=1]
data get entity @s SelectedItem.components."minecraft:food".eat_seconds
data get entity @s SelectedItem.components."minecraft:fire_resistant"
