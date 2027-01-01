give @s stick[consumable={}]
give @s stick[consumable={consume_seconds:1.0f,sound:"minecraft:intentionally_empty"}]
give @s stick[minecraft:consumable={sound:"minecraft:entity.generic.drink"},custom_data={consumable:{}}]
give @s stick[equippable={slot:"head"}]
give @s bread[!consumable]
summon item ~ ~ ~ {Item:{id:"minecraft:stick",components:{"minecraft:equippable":{slot:"chest",equip_sound:"minecraft:intentionally_empty"}}}}
say consumable={}
give @s stick[consumable={sound:"intentionally_empty"},equippable={slot:"head",can_be_sheared:true}]
give @s goat_horn[instrument={sound_event:"intentionally_empty",use_duration:1,range:1,description:""}]
clear @s stick[consumable={}]
data modify entity @s equipment.head.components."minecraft:equippable".equip_sound set value "intentionally_empty"
