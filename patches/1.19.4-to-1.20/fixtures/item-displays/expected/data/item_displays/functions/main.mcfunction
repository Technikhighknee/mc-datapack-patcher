summon item_display ~ ~1 ~ {item:{id:"minecraft:diamond",Count:1b},transformation:{translation:[0f,0.5f,0f],left_rotation:[0f,0f,0f,1f],scale:[2f,2f,2f],right_rotation:[-0.5f,0.5f,0.5f,0.5f]}}
summon minecraft:item_display ~ ~ ~ {item:{id:"minecraft:stick",Count:1b},transformation:{translation:[0f,0f,0f],left_rotation:[0f,0f,0f,1f],scale:[1f,1f,1f],right_rotation:[0f,1f,0f,0f]}}
summon item_display ~ ~ ~ {transformation:{translation:[0f,0f,0f],left_rotation:[0f,0f,0f,1f],scale:[1f,1f,1f],right_rotation:[0f,1f,0f,0f]}}
summon item_display ~ ~ ~ {transformation:{translation:[0f,0f,0f],left_rotation:[0f,0f,0f,1f],scale:[1f,1f,1f],right_rotation:[0f,0.7071068f,0.7071068f,0f]}}
summon item_display ~ ~ ~ {transformation:[-2f,0f,-1f,0.5f,0f,2f,0f,0f,1f,0f,-2f,0f,0f,0f,0f,1f]}
summon block_display ~ ~ ~ {block_state:{Name:"minecraft:stone"},Passengers:[{id:"minecraft:item_display",item:{id:"minecraft:stick",Count:1b},transformation:{translation:[0f,0f,0f],left_rotation:[0f,0f,0f,1f],scale:[1f,1f,1f],right_rotation:[0f,1f,0f,0f]}},{id:"minecraft:text_display",text:'"item_display"'}]}
data merge entity @e[type=item_display,limit=1] {transformation:{right_rotation:[0f,1f,0f,0f]}}
data merge entity @e[type=item_display,limit=1] {transformation:{scale:[3f,3f,3f]},start_interpolation:0}
data merge entity @e[type=block_display,limit=1] {transformation:{right_rotation:[0f,0f,0f,1f]}}
execute summon block_display run say item_display
execute summon item_display at @s run function datapack_patcher:item_displays/main_1
data merge entity @e[type=item_display,limit=1] {transformation:{right_rotation:[0f,1f,0f,0f]}}
