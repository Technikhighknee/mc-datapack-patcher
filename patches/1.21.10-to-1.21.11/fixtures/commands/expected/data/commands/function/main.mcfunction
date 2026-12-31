worldborder set 100 60s
worldborder set 100
worldborder add -20 5s
worldborder add 10 0
execute as @p run worldborder warning time 15s
worldborder warning distance 15
worldborder damage buffer 5
$worldborder set $(size) $(seconds)s
say worldborder set 100 60
summon zombified_piglin ~ ~ ~ {angry_at:[I;1,2,3,4],AngerTime:400,Tags:["AngryAt"]}
summon minecart ~ ~ ~ {Passengers:[{id:"minecraft:wolf",angry_at:[I;1,2,3,4]}]}
data modify entity @s angry_at set from entity @p UUID
data get entity @e[type=wolf,limit=1,nbt={angry_at:[I;1,2,3,4]}] angry_at[0]
execute if data entity @s Passengers[0].angry_at run say AngryAt
data modify storage commands:memory AngryAt set from entity @s angry_at
data merge storage commands:memory {AngryAt:[I;1,2,3,4]}
give @s bread[consumable={animation:"trident",consume_seconds:2}]
give @s bread[consumable={animation:"eat"},custom_data={animation:"spear"}]
item replace entity @s weapon with trident[minecraft:consumable={animation:"trident"}]
summon item ~ ~ ~ {Item:{id:"minecraft:bread",components:{"minecraft:consumable":{animation:"trident"}}}}
item modify entity @s weapon {function:"minecraft:filtered",item_filter:{items:"minecraft:stick"},on_pass:{function:"minecraft:set_count",count:2}}
tellraw @a [{"sprite":"item/apple","atlas":"minecraft:items"},{"atlas":"minecraft:items","sprite":"minecraft:item/bread"},{"sprite":"block/stone"},{"atlas":"minecraft:gui","sprite":"icon/info"}]
clear @s #enchantable/sweeping
execute if items entity @s weapon #minecraft:enchantable/sweeping run say has a sword
advancement grant @s only minecraft:recipes/redstone/waxed_copper_bulb_from_honeycomb
