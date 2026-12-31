recipe give @a minecraft:sugar_from_sugar_cane
recipe take @a sugar_from_sugar_cane
say sugar
give @s sugar
playsound minecraft:entity.parrot.imitate.zombie master @a
execute if block ~ ~ ~ #sugar:dirt_like run say #dirt_like
