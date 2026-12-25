export function getPostTitlePlain( renderedTitle: string ): string {
	if ( typeof document === 'undefined' ) {
		return renderedTitle;
	}

	const textarea = document.createElement( 'textarea' );
	textarea.innerHTML = renderedTitle;

	return textarea.value;
}
