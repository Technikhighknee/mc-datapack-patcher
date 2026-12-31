give @s stick[consumable={sound:"minecraft:entity.generic.eat"}]
give @s stick[consumable={consume_seconds:1.0f}]
give @s stick[minecraft:consumable={sound:"minecraft:entity.generic.drink"},custom_data={consumable:{}}]
give @s stick[equippable={equip_sound:"minecraft:item.armor.equip_generic",slot:"head"}]
give @s bread[!consumable]
summon item ~ ~ ~ {Item:{id:"minecraft:stick",components:{"minecraft:equippable":{slot:"chest"}}}}
say consumable={}
