import { type V1Element } from '@elementor/editor-elements';

export function mirrorChildrenToModel( element: V1Element ): V1Element {
	const getProp = element.model.get;

	element.model.get = ( ( key: Parameters< typeof getProp >[ 0 ] ) =>
		key === 'elements'
			? ( element.children ?? [] ).map( ( { model } ) => model )
			: getProp( key ) ) as typeof getProp;

	return element;
}
