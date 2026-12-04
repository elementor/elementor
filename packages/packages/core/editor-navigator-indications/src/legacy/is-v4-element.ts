import { getLegacyWindow, type LegacyModel } from './types';

export function isV4Element( model: LegacyModel ) {
	const elementor = getLegacyWindow().elementor;
	const elType = model.get( 'elType' ) as string | undefined;

	if ( ! elType ) {
		return false;
	}

	return (
		!! elementor?.helpers?.isAtomicWidget?.( model ) ||
		!! elementor?.config?.elements?.[ elType ]?.meta?.is_compound
	);
}
