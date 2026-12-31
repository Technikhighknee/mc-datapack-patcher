particle minecraft:item{item:"minecraft:snowball"} ~ ~1 ~ 0.1 0.1 0.1 0 10
execute as @a at @s run particle minecraft:current_down{radius:0.5} ~ ~ ~
particle bubble ~ ~ ~
summon area_effect_cloud ~ ~ ~ {custom_particle:{type:"minecraft:item",item:"minecraft:snowball"}}
kill @e[type=#minecraft:immune_to_freezing]
kill @e[type=!#immune_to_regeneration]
kill @e[type=#effects:freeze_immune_entity_types]
say item_snowball #minecraft:freeze_immune_entity_types
