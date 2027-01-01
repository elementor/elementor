const ZERO_PATCH_VERSION = /^(\d+\.\d+)\.0$/;

export function formatRequiredVersion( version: string ): string {
	return version.replace( ZERO_PATCH_VERSION, '$1' );
}
