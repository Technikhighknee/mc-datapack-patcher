recipe give @a minecraft:gold_ingot
recipe take @a mossy_cobblestone
recipe give @a gold_ingot_from_nuggets
recipe give @a ids:gold_ingot
give @p gold_ingot
advancement grant @a only minecraft:recipes/misc/iron_ingot
advancement grant @a only minecraft:recipes/decorations/slime_block
scoreboard objectives add playtime minecraft.custom:minecraft.play_one_minute
scoreboard objectives add play_one_minute dummy
playsound minecraft:item.sweet_berries.pick_from_bush master @a
stopsound @a * item.sweet_berries.pick_from_bush
tellraw @a {"translate":"stat.minecraft.play_one_minute"}
say play_one_minute
