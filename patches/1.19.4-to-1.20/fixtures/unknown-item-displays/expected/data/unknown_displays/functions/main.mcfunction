execute summon item_display run function datapack_patcher:unknown_displays/main_1
data merge entity @s {transformation:{right_rotation:[0f,0f,0f,1f]}}
data modify entity @s transformation set from storage unknown_displays:data transformation
data merge entity @s {transformation:{scale:[3f,3f,3f]}}
