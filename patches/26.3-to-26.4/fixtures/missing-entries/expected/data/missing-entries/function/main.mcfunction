# These entries do not exist, so the commands always failed.
# advancement grant @s only missing-entries:unknown
# execute as @a run recipe give @s missing-entries:unknown
# locate structure #missing-entries:unknown
execute store success score @s result run function datapack_patcher:missing-entries/main_1
# These exist.
advancement grant @s only minecraft:story/root
execute if entity @s[advancements={missing-entries:unknown=true}] run say hi
