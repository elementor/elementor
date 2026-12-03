import { ContainerHelper } from '../../../utils/container-helper';
import { isCompoundAtomicType } from '../../../utils/element-types';

export const isStructureIndicationsEnabled = () => {
	if ( ! ContainerHelper.isV4OptIn() ) {
		return false;
	}

	return !! elementorCommon?.config?.experimentalFeatures?.e_atomic_elements;
};

export const isStructureCustomCssAvailable = () => {
	const fromConfig = elementor?.config?.structureIndications?.isCustomCssAvailable;

	if ( 'boolean' === typeof fromConfig ) {
		return fromConfig;
	}

	return ! elementor?.config?.v4Promotions?.customCss;
};

export const isV4NavigatorElement = ( model ) => {
	if ( ! model?.get ) {
		return false;
	}

	const elType = model.get( 'elType' );

	return elementor.helpers.isAtomicWidget( model ) || isCompoundAtomicType( elType );
};
