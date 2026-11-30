export async function copyCreativePrompt( prompt: string ): Promise< boolean > {
	if ( ! navigator.clipboard?.writeText ) {
		return false;
	}

	try {
		await navigator.clipboard.writeText( prompt );

		return true;
	} catch {
		return false;
	}
}