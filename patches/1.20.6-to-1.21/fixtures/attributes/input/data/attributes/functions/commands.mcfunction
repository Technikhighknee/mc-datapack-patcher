attribute @s generic.max_health modifier add 1-0-0-0-1 "Extra Health" 4 add_value
execute as @a[scores={level=5..}] run attribute @s minecraft:generic.armor modifier add 0F5B6D1C-0000-4000-8000-0000000000AB armor 2.5 add_multiplied_base
attribute @s generic.max_health modifier remove 1-0-0-0-1
execute store result score @s hp run attribute @s generic.max_health modifier value get 1-0-0-0-1 10
attribute @s generic.max_health base set 40
give @s diamond_sword[attribute_modifiers={modifiers:[{type:"generic.attack_damage",uuid:[I;0,0,0,7],name:"Sharp",amount:10.5d,operation:"add_value",slot:"mainhand"}]},custom_name='"Sharp Sword"'] 1
summon zombie ~ ~ ~ {CustomName:'"Boss"',Attributes:[{Name:"generic.max_health",Base:100.0},{Name:"generic.attack_damage",Base:5,Modifiers:[{UUID:[I;0,0,0,9],Name:"Rage",Amount:2.0,Operation:1}]}],HandItems:[{id:"minecraft:iron_sword",count:1,components:{"minecraft:attribute_modifiers":{modifiers:[{type:"generic.attack_damage",uuid:[I;-885041709,1683771192,-1533567981,-1556236849],name:"Weapon modifier",amount:20,operation:"add_value"}]}}},{}]}
say attribute @s generic.max_health modifier remove 1-0-0-0-1
execute if score run gate matches 1 run attribute @s minecraft:generic.max_health modifier add 1-0-0-0-1 "Bonus" 4 add_value
