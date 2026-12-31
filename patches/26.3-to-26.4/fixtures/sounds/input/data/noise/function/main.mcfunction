give @s stick[consumable={}]
give @s stick[consumable={consume_seconds:1.0f,sound:"minecraft:intentionally_empty"}]
give @s stick[minecraft:consumable={sound:"minecraft:entity.generic.drink"},custom_data={consumable:{}}]
give @s stick[equippable={slot:"head"}]
give @s bread[!consumable]
summon item ~ ~ ~ {Item:{id:"minecraft:stick",components:{"minecraft:equippable":{slot:"chest",equip_sound:"minecraft:intentionally_empty"}}}}
say consumable={}
