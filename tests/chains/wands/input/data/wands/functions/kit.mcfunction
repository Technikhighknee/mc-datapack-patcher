give @s minecraft:diamond_sword{display:{Name:'{"text":"Excalibur","color":"gold","italic":false}',Lore:['{"text":"Old blade"}']},Enchantments:[{id:"minecraft:sharpness",lvl:5s}],Unbreakable:1b,HideFlags:5,kit:1b} 1
give @p potion{Potion:"minecraft:strong_healing",CustomPotionColor:255}
give @p written_book{title:"Guide",author:"Me",pages:['{"text":"Click","clickEvent":{"action":"run_command","value":"/give @s stick{a:1b}"}}']}
give @s player_head{SkullOwner:"Notch"}
give @s carrot_on_a_stick{CustomModelData:7,wand:1b}
execute as @a[nbt={SelectedItem:{id:"minecraft:carrot_on_a_stick",tag:{wand:1b}}}] run function wands:cast
execute as @a[scores={use=1..},nbt={Inventory:[{Slot:103b,id:"minecraft:diamond_helmet"}]}] run say helmet {a:1}
execute store result score @s n run clear @s carrot_on_a_stick{wand:1b} 0
summon zombie ~ ~ ~ {HandItems:[{id:"minecraft:iron_sword",Count:1b,tag:{Enchantments:[{id:"fire_aspect",lvl:1s}]}},{}],ArmorItems:[{},{},{},{id:"leather_helmet",Count:1b,tag:{display:{color:255}}}],Attributes:[{Name:"generic.max_health",Base:40d}],Health:40f,CustomName:'"Boss"'}
summon item ~ ~1 ~ {Item:{id:"minecraft:diamond",Count:3b,tag:{special:1b}},PickupDelay:20s}
data modify storage wands:x item set from entity @s SelectedItem.tag.wand
item replace entity @s armor.chest with elytra{Damage:10,AttributeModifiers:[{AttributeName:"generic.armor",Name:"a",Amount:4,Operation:0,UUID:[I;1,2,3,4],Slot:"chest"}]}
particle dust 1 0 0 1 ~ ~ ~ 0 0 0 0 1
particle block stone ~ ~ ~ 0 0 0 0 1
setblock ~ ~ ~ chest{Items:[{Slot:0b,id:"apple",Count:5b}]}
kill @e[type=item,nbt={Item:{id:"minecraft:dirt"}}]
attribute @s generic.max_health modifier add 1-2-3-4-5 "x" 4 add
tellraw @a ["",{"text":"Hi","hoverEvent":{"action":"show_text","contents":"yo"}}]
gamerule doDaylightCycle false
time set day
