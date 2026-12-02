export function resolveModes( { devOnly, prodOnly } ) {
	if ( devOnly ) {
		return [ false ];
	}

	return prodOnly ? [ true ] : [ false, true ];
}
