import { useEffect, useState } from 'react';
import { autoUpdate, offset, size, useFloating } from '@floating-ui/react';

type Options = {
	element: HTMLElement;
	isSelected: boolean;
	isHighlighted?: boolean;
};

export function useFloatingOnElement( { element, isSelected, isHighlighted = false }: Options ) {
	const [ isOpen, setIsOpen ] = useState( false );
	const isVisible = isOpen || isSelected || isHighlighted;
	const sizeModifier = 2;

	const { refs, floatingStyles, context } = useFloating( {
		// Must be controlled for interactions (like hover) to work.
		open: isVisible,
		onOpenChange: setIsOpen,

		// The reference lives inside the preview iframe, where Floating UI cannot observe it moving when only
		// its layout changes (for example a Submenu re-placed by a setting, a style or an ancestor). The frame
		// loop re-reads the reference rect each frame and only recomputes the position when it differs.
		whileElementsMounted: ( reference, floating, update ) =>
			autoUpdate( reference, floating, update, { animationFrame: true } ),

		middleware: [
			// Match the floating element's size to the reference element.

			size( () => {
				return {
					apply( { elements, rects } ) {
						Object.assign( elements.floating.style, {
							width: `${ rects.reference.width + sizeModifier }px`,
							height: `${ rects.reference.height + sizeModifier }px`,
						} );
					},
				};
			} ),
			// Center the floating element on the reference element.
			offset( ( { rects } ) => -rects.reference.height / 2 - rects.floating.height / 2 ),
		],
	} );

	useEffect( () => {
		// Update the reference manually because Floating UI does not recalculate
		// the reference element when it is being used in `option.elements.reference`.
		// @link https://github.com/floating-ui/floating-ui/blob/master/packages/react/src/hooks/useFloatingRootContext.ts
		refs.setReference( element );
	}, [ element, refs ] );

	return {
		isVisible,
		context,
		floating: {
			setRef: refs.setFloating,
			ref: refs.floating,
			styles: floatingStyles,
		},
	};
}
