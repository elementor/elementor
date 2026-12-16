import * as React from 'react';
import { createContext, type PropsWithChildren, type RefObject, useContext } from 'react';

// A control that shows a replacement (e.g. a dynamic tag) in only part of its row can point the replacement's
// popovers to the whole row, so they open at the row's end like on a full-width control.
const ControlPopoverAnchorContext = createContext< RefObject< HTMLElement > | null >( null );

type ControlPopoverAnchorProviderProps = PropsWithChildren< { anchorRef: RefObject< HTMLElement > } >;

export const ControlPopoverAnchorProvider = ( { anchorRef, children }: ControlPopoverAnchorProviderProps ) => (
	<ControlPopoverAnchorContext.Provider value={ anchorRef }>{ children }</ControlPopoverAnchorContext.Provider>
);

export const useControlPopoverAnchor = () => useContext( ControlPopoverAnchorContext );
