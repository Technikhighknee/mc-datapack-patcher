# Hidden attributes need the default attributes of weapons
give @s diamond_sword{HideFlags:2}
give @s diamond_chestplate{HideFlags:2}

# Lists without a valid modifier removed the default attributes
give @s iron_axe{AttributeModifiers:[]}
give @s iron_axe{AttributeModifiers:[{}]}
