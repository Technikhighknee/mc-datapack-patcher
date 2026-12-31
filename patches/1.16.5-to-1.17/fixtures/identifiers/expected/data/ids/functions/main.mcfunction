recipe give @a minecraft:gold_ingot_from_smelting_gold_ore
recipe take @a mossy_cobblestone_from_vine
recipe give @a gold_ingot_from_nuggets
recipe give @a ids:gold_ingot
give @p gold_ingot
advancement grant @a only minecraft:recipes/misc/iron_ingot_from_smelting_iron_ore
advancement grant @a only minecraft:recipes/redstone/slime_block
scoreboard objectives add playtime minecraft.custom:minecraft.play_time
scoreboard objectives add play_one_minute dummy
playsound minecraft:block.sweet_berry_bush.pick_berries master @a
stopsound @a * block.sweet_berry_bush.pick_berries
tellraw @a {"translate":"stat.minecraft.play_time"}
say play_one_minute
