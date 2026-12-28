import * as React from 'react';
import { createContext, type PropsWithChildren, useContext } from 'react';
import { type ElementID } from '@elementor/editor-elements';

const NO_LINKED_ELEMENTS: ElementID[] = [];

const Context = createContext< ElementID[] >( NO_LINKED_ELEMENTS );

type Props = PropsWithChildren< {
	elementIds: ElementID[];
} >;

// Elements that receive the edited element's local style and class edits. Unlike `StylesFieldTargetsProvider`, the
// edited element stays the main target, and edits of a global class are not spread.
export function LinkedElementsProvider( { children, elementIds }: Props ) {
	return <Context.Provider value={ elementIds }>{ children }</Context.Provider>;
}

export function useLinkedElements() {
	return useContext( Context );
}
