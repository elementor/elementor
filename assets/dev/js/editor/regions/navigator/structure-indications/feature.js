import { isCompoundAtomicType } from '../../../utils/element-types';

const INTERACTIONS_EXPERIMENT = 'e_interactions';

export const isStructureIndicationsEnabled = () => {
	return !! elementorCommon?.config?.experimentalFeatures?.[ INTERACTIONS_EXPERIMENT ];
};

export const isStructureIndicationElement = ( model ) => {
	const elType = model?.get?.( 'elType' );

	return Boolean( elType && 'document' !== elType );
};

export const isV4NavigatorElement = ( model ) => {
	if ( ! model?.get ) {
		return false;
	}

	const elType = model.get( 'elType' );

	return elementor.helpers.isAtomicWidget( model ) || isCompoundAtomicType( elType );
};