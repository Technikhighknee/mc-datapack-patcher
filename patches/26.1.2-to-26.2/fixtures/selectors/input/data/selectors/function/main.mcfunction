# An exact type decides the result. Tags in front of it become predicates.
kill @e[type=#minecraft:undead,type=zombie]
execute as @e[type=#minecraft:undead,type=#minecraft:raiders,type=pillager,limit=1] run say hi
tellraw @a {"selector":"@e[type=#minecraft:undead,type=zombie]"}
# An exact team decides the result.
kill @e[team=!red,team=!green,team=blue]
# These remain valid.
kill @e[type=#minecraft:undead,type=!zombie]
kill @e[team=!red,team=!blue]
# This never finds anything.
kill @e[team=!red,team=red]
