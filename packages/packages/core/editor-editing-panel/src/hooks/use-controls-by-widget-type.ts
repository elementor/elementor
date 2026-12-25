import { type Control, getElementType } from '@elementor/editor-elements';

import { getControlsByBind } from '../utils/get-controls-by-bind';

export function useControlsByWidgetType( type: string ): Record< string, Control > {
	const elementType = getElementType( type );

	if ( ! elementType ) {
		return {};
	}

	return getControlsByBind( elementType.controls );
}
