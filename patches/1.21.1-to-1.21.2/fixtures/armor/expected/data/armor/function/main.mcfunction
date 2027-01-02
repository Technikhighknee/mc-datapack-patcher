# Armor kept its default attributes with an empty list, unlike weapons.
give @s minecraft:netherite_boots[attribute_modifiers={modifiers:[{type:"minecraft:armor",id:"minecraft:armor.boots",amount:3,operation:"add_value",slot:"feet"},{type:"minecraft:armor_toughness",id:"minecraft:armor.boots",amount:3,operation:"add_value",slot:"feet"},{type:"minecraft:knockback_resistance",id:"minecraft:armor.boots",amount:0.1,operation:"add_value",slot:"feet"}],show_in_tooltip:false}]
give @s turtle_helmet
give @s diamond_sword[attribute_modifiers={modifiers:[],show_in_tooltip:false}]
summon item_frame ~ ~ ~ {Item:{id:"minecraft:iron_horse_armor",count:1,components:{"minecraft:attribute_modifiers":{modifiers:[{type:"minecraft:armor",id:"minecraft:armor.body",amount:5,operation:"add_value",slot:"body"},{type:"minecraft:armor_toughness",id:"minecraft:armor.body",amount:0,operation:"add_value",slot:"body"}],show_in_tooltip:false}}}}
item modify entity @s armor.head {function:"minecraft:set_components",components:{"minecraft:attribute_modifiers":{modifiers:[]}}}
