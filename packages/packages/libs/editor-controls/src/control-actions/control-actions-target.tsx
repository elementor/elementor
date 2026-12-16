import * as React from 'react';
import { createContext, type PropsWithChildren, useContext, useMemo } from 'react';
import { type ElementID } from '@elementor/editor-elements';
import { type PropKey } from '@elementor/editor-props';

import { useBoundProp } from '../bound-prop-context';

// What the floating action bar of a control acts on, for actions that need more than the bound prop
// (e.g. an AI prompt). The provider captures the bound prop where it is placed, so a control can describe
// itself (e.g. the image) even when its bar sits on an inner prop (e.g. the image's `src`).
export type ControlActionsTarget = {
	elementId?: ElementID;
	controlType: string;
	bind: PropKey;
	path: PropKey[];
};

const ControlActionsTargetContext = createContext< ControlActionsTarget | null >( null );

type ControlActionsTargetProviderProps = PropsWithChildren< {
	elementId?: ElementID;
	controlType: string;
} >;

export const ControlActionsTargetProvider = ( {
	elementId,
	controlType,
	children,
}: ControlActionsTargetProviderProps ) => {
	const { bind, path } = useBoundProp();

	const target = useMemo(
		() => ( { elementId, controlType, bind, path } ),
		// `path` is rebuilt on every render; its content is what matters.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ elementId, controlType, bind, path.join( '.' ) ]
	);

	return <ControlActionsTargetContext.Provider value={ target }>{ children }</ControlActionsTargetContext.Provider>;
};

export const useControlActionsTarget = () => useContext( ControlActionsTargetContext );
