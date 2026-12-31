setblock ~ ~ ~ minecraft:iron_chain
setblock ~ ~ ~ iron_chain[axis=x,waterlogged=true] keep
fill ~ ~ ~ ~5 ~ ~5 iron_chain[axis=z] replace minecraft:iron_chain
fill ~ ~ ~ ~5 ~ ~5 minecraft:stone replace iron_chain[axis=x]
clone ~ ~ ~ ~1 ~1 ~1 ~5 ~ ~ filtered iron_chain move
clone ~ ~ ~ ~1 ~1 ~1 ~5 ~ ~ strict filtered minecraft:iron_chain force
give @s iron_chain 16
give @s minecraft:iron_chain[custom_name="chain",lore=["minecraft:chain mail"]] 1
$give $(player) iron_chain $(count)
clear @a iron_chain 0
give @s stick[item_model="minecraft:iron_chain"]
give @s diamond_pickaxe[can_break={blocks:"iron_chain"},repairable={items:["minecraft:iron_chain","minecraft:stick"]}]
give @s bundle[bundle_contents=[{id:"iron_chain"},{id:"minecraft:iron_chain",count:3}]]
item replace entity @s weapon.mainhand with iron_chain 2
item replace block ~ ~ ~ container.0 with minecraft:iron_chain
execute if block ~ ~1 ~ iron_chain[axis=y] unless block ~ ~2 ~ minecraft:iron_chain run say chain
execute if items entity @s weapon.* iron_chain run say minecraft:chain
execute if items block ~ ~ ~ container.* minecraft:iron_chain[count=1] run say hi
execute as @e[type=item,nbt={Item:{id:"minecraft:iron_chain"}}] run kill @s
summon falling_block ~ ~ ~ {BlockState:{Name:"iron_chain"},Time:1}
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:iron_chain",Properties:{axis:"x"}}}
summon armor_stand ~ ~ ~ {equipment:{mainhand:{id:"minecraft:iron_chain",count:1}},Tags:["chain"]}
summon block_display ~ ~ ~ {block_state:{Name:"minecraft:iron_chain"},CustomName:"chain"}
setblock ~ ~ ~ chest{Items:[{Slot:0b,id:"iron_chain",count:4}]}
setblock ~ ~ ~ command_block{Command:"setblock ~ ~ ~ minecraft:iron_chain"}
particle block{block_state:"minecraft:iron_chain"} ~ ~ ~
loot spawn ~ ~ ~ loot minecraft:blocks/iron_chain
loot spawn ~ ~ ~ mine ~ ~ ~ iron_chain
recipe give @a minecraft:iron_chain
recipe take @a iron_chain
advancement grant @s only minecraft:recipes/decorations/iron_chain
scoreboard objectives add mined minecraft.mined:minecraft.iron_chain
scoreboard objectives add used used:iron_chain
execute if data entity @s Inventory[{id:"minecraft:iron_chain"}] run say hi
data modify storage anchor:main item set value {id:"minecraft:iron_chain",count:1}
tellraw @a {"text":"minecraft:chain","hover_event":{"action":"show_item","id":"iron_chain"}}
scoreboard objectives add chain dummy
scoreboard players set chain chain 1
execute if score chain chain matches 1 run tag @s add chain
team add chain
data modify storage anchor:chain chain set value "chain"
summon creeper ~ ~ ~ {Tags:["chain"],CustomName:"chain"}
give @s chainmail_boots
setblock ~ ~ ~ chain_command_block
attribute @s armor modifier add minecraft:links 1 add_value
summon armor_stand ~ ~ ~ {attributes:[{id:"armor",base:1,modifiers:[{id:"chain",amount:1,operation:"add_value"}]}]}
say setblock ~ ~ ~ minecraft:chain
data modify storage anchor:main count set from entity @s Inventory[{id:"minecraft:iron_chain"}].count
