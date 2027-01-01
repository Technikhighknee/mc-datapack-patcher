give @s stick[consumable={sound:"minecraft:entity.generic.eat"}]
give @s stick[consumable={consume_seconds:1.0f}]
give @s stick[minecraft:consumable={sound:"minecraft:entity.generic.drink"},custom_data={consumable:{}}]
give @s stick[equippable={slot:"head",equip_sound:"minecraft:item.armor.equip_generic"}]
give @s bread[!consumable]
summon item ~ ~ ~ {Item:{id:"minecraft:stick",components:{"minecraft:equippable":{slot:"chest"}}}}
say consumable={}
give @s stick[consumable={},equippable={slot:"head",can_be_sheared:true,equip_sound:"minecraft:item.armor.equip_generic",shearing_sound:"minecraft:item.shears.snip"}]
give @s goat_horn[instrument={sound_event:{sound_id:"minecraft:intentionally_empty"},use_duration:1,range:1,description:""}]
clear @s stick[consumable={sound:"minecraft:entity.generic.eat"}]
data modify entity @s equipment.head.components."minecraft:equippable".equip_sound set value {sound_id:"minecraft:intentionally_empty"}
