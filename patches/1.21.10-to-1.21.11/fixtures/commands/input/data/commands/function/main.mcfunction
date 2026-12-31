worldborder set 100 60
worldborder set 100
worldborder add -20 5
worldborder add 10 0
execute as @p run worldborder warning time 15
worldborder warning distance 15
worldborder damage buffer 5
$worldborder set $(size) $(seconds)
say worldborder set 100 60
summon zombified_piglin ~ ~ ~ {AngryAt:[I;1,2,3,4],AngerTime:400,Tags:["AngryAt"]}
summon minecart ~ ~ ~ {Passengers:[{id:"minecraft:wolf",AngryAt:[I;1,2,3,4]}]}
data modify entity @s AngryAt set from entity @p UUID
data get entity @e[type=wolf,limit=1,nbt={AngryAt:[I;1,2,3,4]}] AngryAt[0]
execute if data entity @s Passengers[0].AngryAt run say AngryAt
data modify storage commands:memory AngryAt set from entity @s AngryAt
data merge storage commands:memory {AngryAt:[I;1,2,3,4]}
give @s bread[consumable={animation:"spear",consume_seconds:2}]
give @s bread[consumable={animation:"eat"},custom_data={animation:"spear"}]
item replace entity @s weapon with trident[minecraft:consumable={animation:"spear"}]
summon item ~ ~ ~ {Item:{id:"minecraft:bread",components:{"minecraft:consumable":{animation:"spear"}}}}
item modify entity @s weapon {function:"minecraft:filtered",item_filter:{items:"minecraft:stick"},modifier:{function:"minecraft:set_count",count:2}}
tellraw @a [{"sprite":"item/apple"},{"atlas":"minecraft:blocks","sprite":"minecraft:item/bread"},{"sprite":"block/stone"},{"atlas":"minecraft:gui","sprite":"icon/info"}]
clear @s #enchantable/sword
execute if items entity @s weapon #minecraft:enchantable/sword run say has a sword
advancement grant @s only minecraft:recipes/building_blocks/waxed_copper_bulb_from_honeycomb
