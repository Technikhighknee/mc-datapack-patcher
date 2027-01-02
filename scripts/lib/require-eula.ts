/** Mojang's servers only run for people who accepted the EULA themselves. */
export function requireEula(): void {
  if (process.env.MINECRAFT_EULA === 'true') return;
  console.error(
    'Running Minecraft servers requires accepting https://aka.ms/MinecraftEULA. Set MINECRAFT_EULA=true to accept it.',
  );
  process.exit(1);
}
