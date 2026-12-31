particle item_snowball ~ ~1 ~ 0.1 0.1 0.1 0 10
execute as @a at @s run particle minecraft:current_down ~ ~ ~
particle bubble ~ ~ ~
summon area_effect_cloud ~ ~ ~ {custom_particle:{type:"minecraft:item_snowball"}}
kill @e[type=#minecraft:freeze_immune_entity_types]
kill @e[type=!#ignores_poison_and_regen]
kill @e[type=#effects:freeze_immune_entity_types]
say item_snowball #minecraft:freeze_immune_entity_types
