export function copyCreativePrompt( prompt: string ): boolean {
	const textarea = document.createElement( 'textarea' );
	textarea.value = prompt;
	textarea.setAttribute( 'readonly', '' );
	textarea.style.position = 'absolute';
	textarea.style.left = '-9999px';
	document.body.appendChild( textarea );
	textarea.select();

	const copied = document.execCommand( 'copy' );
	document.body.removeChild( textarea );

	return copied;
}
