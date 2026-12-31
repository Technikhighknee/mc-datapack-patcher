setblock ~ ~ ~ minecraft:chain
setblock ~ ~ ~ chain[axis=x,waterlogged=true] keep
fill ~ ~ ~ ~5 ~ ~5 chain[axis=z] replace minecraft:chain
fill ~ ~ ~ ~5 ~ ~5 minecraft:stone replace chain[axis=x]
clone ~ ~ ~ ~1 ~1 ~1 ~5 ~ ~ filtered chain move
clone ~ ~ ~ ~1 ~1 ~1 ~5 ~ ~ strict filtered minecraft:chain force
give @s chain 16
give @s minecraft:chain[custom_name="chain",lore=["minecraft:chain mail"]] 1
$give $(player) chain $(count)
clear @a chain 0
give @s stick[item_model="minecraft:chain"]
give @s diamond_pickaxe[can_break={blocks:"chain"},repairable={items:["minecraft:chain","minecraft:stick"]}]
give @s bundle[bundle_contents=[{id:"chain"},{id:"minecraft:chain",count:3}]]
item replace entity @s weapon.mainhand with chain 2
item replace block ~ ~ ~ container.0 with minecraft:chain
execute if block ~ ~1 ~ chain[axis=y] unless block ~ ~2 ~ minecraft:chain run say chain
execute if items entity @s weapon.* chain run say minecraft:chain
execute if items block ~ ~ ~ container.* minecraft:chain[count=1] run say hi
execute as @e[type=item,nbt={Item:{id:"minecraft:chain"}}] run kill @s
summon falling_block ~ ~ ~ {BlockState:{Name:"chain"},Time:1}
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:chain",Properties:{axis:"x"}}}
summon armor_stand ~ ~ ~ {equipment:{mainhand:{id:"minecraft:chain",count:1}},Tags:["chain"]}
summon block_display ~ ~ ~ {block_state:{Name:"minecraft:chain"},CustomName:"chain"}
setblock ~ ~ ~ chest{Items:[{Slot:0b,id:"chain",count:4}]}
setblock ~ ~ ~ command_block{Command:"setblock ~ ~ ~ minecraft:chain"}
particle block{block_state:"minecraft:chain"} ~ ~ ~
loot spawn ~ ~ ~ loot minecraft:blocks/chain
loot spawn ~ ~ ~ mine ~ ~ ~ chain
recipe give @a minecraft:chain
recipe take @a chain
advancement grant @s only minecraft:recipes/decorations/chain
scoreboard objectives add mined minecraft.mined:minecraft.chain
scoreboard objectives add used used:chain
execute if data entity @s Inventory[{id:"minecraft:chain"}] run say hi
data modify storage anchor:main item set value {id:"minecraft:chain",count:1}
tellraw @a {"text":"minecraft:chain","hover_event":{"action":"show_item","id":"chain"}}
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
data modify storage anchor:main count set from entity @s Inventory[{id:"minecraft:chain"}].count
