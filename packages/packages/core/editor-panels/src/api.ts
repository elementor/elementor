import { type ComponentType } from 'react';
import {
	__privateIsRouteActive as isRouteActive,
	__privateRunCommand as runCommand,
	__privateUseRouteStatus as useRouteStatus,
	type UseRouteStatusOptions,
} from '@elementor/editor-v1-adapters';
import { __getState as getState, __useDispatch as useDispatch, __useSelector as useSelector } from '@elementor/store';

import { injectIntoPanels } from './location';
import { selectOpenId, slice } from './store';
import { V2_PANEL } from './sync';

export type PanelDeclaration< TOnOpenReturn = unknown > = {
	id: string;
	component: ComponentType;
	isOpenPreviousElement?: boolean;
	keepMounted?: boolean;
} & UseActionsOptions< TOnOpenReturn > &
	UseRouteStatusOptions;

export function createPanel< TOnOpenReturn >( {
	id,
	component,
	onOpen,
	onClose,
	allowedEditModes,
	blockOnKitRoutes,
	isOpenPreviousElement = false,
	keepMounted = false,
}: PanelDeclaration< TOnOpenReturn > ) {
	const usePanelStatus = createUseStatus( id, {
		allowedEditModes,
		blockOnKitRoutes,
	} );

	const usePanelActions = createUseActions(
		id,
		usePanelStatus,
		{
			onOpen,
			onClose,
		},
		isOpenPreviousElement
	);

	return {
		panel: {
			id,
			component,
			keepMounted,
		},
		usePanelStatus,
		usePanelActions,
		isPanelOpen: () => selectOpenId( getState() ) === id && isRouteActive( V2_PANEL ),
	};
}

export function registerPanel( {
	id,
	component,
	keepMounted,
}: Pick< PanelDeclaration, 'id' | 'component' | 'keepMounted' > ) {
	injectIntoPanels( {
		id,
		component,
		keepMounted,
	} );
}

type UseStatus = () => {
	isOpen: boolean;
	isBlocked: boolean;
};

export function useIsPanelOpen( id: PanelDeclaration[ 'id' ] ) {
	return createUseStatus( id )().isOpen;
}

function createUseStatus( id: PanelDeclaration[ 'id' ], options: UseRouteStatusOptions = {} ): UseStatus {
	return () => {
		const openPanelId = useSelector( selectOpenId );
		const v1PanelStatus = useRouteStatus( V2_PANEL, options );

		return {
			isOpen: openPanelId === id && v1PanelStatus.isActive,
			isBlocked: v1PanelStatus.isBlocked,
		};
	};
}

export type CloseOptions = {
	/**
	 * Re-select the element that was selected when the panel opened (only for `isOpenPreviousElement` panels).
	 * Pass `false` when the caller is navigating to another panel and re-selecting would open the editing panel.
	 */
	restoreSelection?: boolean;
};

type UseActionsOptions< TOnOpenReturn > = {
	onOpen?: () => TOnOpenReturn;
	onClose?: ( state: TOnOpenReturn ) => Promise< void >;
};

function createUseActions< TOnOpenReturn >(
	id: PanelDeclaration[ 'id' ],
	useStatus: UseStatus,
	options: UseActionsOptions< TOnOpenReturn > = {},
	isOpenPreviousElement?: boolean
) {
	let stateSnapshot: TOnOpenReturn | null = null;
	let previousSelectedElement: string | null = null;

	return () => {
		const dispatch = useDispatch();
		const { isBlocked } = useStatus();

		return {
			open: async () => {
				if ( isBlocked ) {
					return;
				}
				if ( isOpenPreviousElement ) {
					previousSelectedElement =
						window.elementor?.selection?.getElements?.()[ 0 ]?.model.get( 'id' ) ?? null;
				}

				dispatch( slice.actions.open( id ) );

				stateSnapshot = options.onOpen?.() ?? null;
			},
			close: async ( { restoreSelection = true }: CloseOptions = {} ) => {
				if ( isBlocked ) {
					return;
				}

				dispatch( slice.actions.close( id ) );

				await options.onClose?.( stateSnapshot as TOnOpenReturn );

				if ( ! restoreSelection ) {
					previousSelectedElement = null;
				}

				if ( previousSelectedElement ) {
					try {
						const container = window.elementor?.getContainer?.( previousSelectedElement );
						runCommand( 'document/elements/select', { container } );
					} catch {}
					previousSelectedElement = null;
				}
			},
		};
	};
}
