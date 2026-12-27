import * as React from 'react';
import { createElement, useMemo, useRef } from 'react';
import { PlusIcon } from '@elementor/icons';
import { bindMenu, bindTrigger, IconButton, Menu, MenuItem, type PopupState, Typography } from '@elementor/ui';
import { capitalize } from '@elementor/utils';
import { __ } from '@wordpress/i18n';

import { type TVariablesList } from '../../storage';
import { trackVariablesManagerEvent } from '../../utils/tracking';
import { getVariableTypes } from '../../variables-registry/variable-type-registry';

export const SIZE = 'tiny';

type MenuOptionConfig = {
	key: string;
	propTypeKey: string;
	variableType: string;
	defaultValue: string;
	icon: React.ElementType;
};

type VariableManagerCreateMenuProps = {
	variables: TVariablesList;
	onCreate: ( type: string, defaultName: string, defaultValue: string ) => void;
	disabled?: boolean;
	menuState: PopupState;
	outlinedTrigger?: boolean;
};

export const VariableManagerCreateMenu = ( {
	variables,
	onCreate,
	menuState,
	outlinedTrigger = false,
}: VariableManagerCreateMenuProps ) => {
	const buttonRef = useRef< HTMLButtonElement >( null );

	const variableTypes = getVariableTypes();

	const menuOptionConfigs = useMemo(
		() =>
			Object.entries( variableTypes )
				.filter( ( [ , variable ] ) => !! variable.defaultValue )
				.map( ( [ key, variable ] ) => ( {
					key,
					propTypeKey: variable.propTypeUtil.key,
					variableType: variable.variableType,
					defaultValue: variable.defaultValue || '',
					icon: variable.icon,
				} ) ),
		[ variableTypes ]
	);

	return (
		<>
			<IconButton
				{ ...bindTrigger( menuState ) }
				ref={ buttonRef }
				size={ SIZE }
				variant={ outlinedTrigger ? 'outlined' : undefined }
				aria-label={ __( 'Add variable', 'elementor' ) }
			>
				<PlusIcon fontSize={ SIZE } />
			</IconButton>

			<Menu
				disablePortal
				MenuListProps={ {
					dense: true,
				} }
				PaperProps={ {
					elevation: 6,
				} }
				{ ...bindMenu( menuState ) }
				anchorEl={ buttonRef.current }
				anchorOrigin={ {
					vertical: 'bottom',
					horizontal: 'right',
				} }
				transformOrigin={ {
					vertical: 'top',
					horizontal: 'right',
				} }
				data-testid="variable-manager-create-menu"
			>
				{ menuOptionConfigs.map( ( config ) => (
					<MenuOption
						key={ config.key }
						config={ config }
						variables={ variables }
						onCreate={ onCreate }
						onClose={ menuState.close }
					/>
				) ) }
			</Menu>
		</>
	);
};

const MenuOption = ( {
	config,
	variables,
	onCreate,
	onClose,
}: {
	config: MenuOptionConfig;
	variables: TVariablesList;
	onCreate: VariableManagerCreateMenuProps[ 'onCreate' ];
	onClose: () => void;
} ) => {
	const displayName = capitalize( config.variableType );

	const handleClick = () => {
		const defaultName = getDefaultName( variables, config.variableType );

		onCreate( config.key, defaultName, config.defaultValue );
		trackVariablesManagerEvent( { action: 'add', varType: config.variableType } );
		onClose();
	};

	return (
		<MenuItem onClick={ handleClick } sx={ { gap: 1.5, cursor: 'pointer' } }>
			{ createElement( config.icon, { fontSize: SIZE, color: 'action' } ) }
			<Typography variant="caption" color="text.primary">
				{ displayName }
			</Typography>
		</MenuItem>
	);
};

export const getDefaultName = ( variables: TVariablesList, baseName: string ) => {
	const pattern = new RegExp( `^${ baseName }-(\\d+)$`, 'i' );

	const takenNumbers = new Set< number >();

	Object.values( variables ).forEach( ( variable ) => {
		const match = variable.label.match( pattern );
		if ( match ) {
			takenNumbers.add( parseInt( match[ 1 ], 10 ) );
		}
	} );

	let counter = 1;
	while ( takenNumbers.has( counter ) ) {
		counter++;
	}

	return `${ baseName }-${ counter }`;
};
