import * as React from 'react';
import { type ElementID, type V1Element } from '@elementor/editor-elements';
import { StructureIcon } from '@elementor/icons';
import { IconButton, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type LockToggleSource } from './track-lock-change';
import { useStructureLock } from './use-structure-lock';

const COMPACT_ICON_SIZE = 16;

const compactButtonSx = { p: 0.5, borderRadius: 0.5 };
const defaultButtonSx = { borderRadius: 1 };

type Props = {
	elementId: ElementID;
	source: LockToggleSource;
	canToggle?: boolean;
	compact?: boolean;
	model?: V1Element[ 'model' ];
};

export function StructureLockToggle( { elementId, source, canToggle = true, compact = false, model }: Props ) {
	const { locked, toggle } = useStructureLock( elementId, model );
	const label = locked
		? __( 'Unlock to edit child elements', 'elementor' )
		: __( 'Lock to hide child elements', 'elementor' );
	const interactive = canToggle || locked;

	const button = (
		<IconButton
			size="tiny"
			aria-label={ interactive ? label : __( 'Structure locked', 'elementor' ) }
			aria-pressed={ ! locked }
			data-locked={ locked }
			disabled={ ! interactive }
			sx={ {
				...( compact ? compactButtonSx : defaultButtonSx ),
				...( ! locked && { backgroundColor: 'action.selected' } ),
			} }
			onClick={ ( event: React.MouseEvent ) => {
				event.stopPropagation();
				toggle( source );
			} }
		>
			<StructureIcon fontSize="tiny" sx={ compact ? { fontSize: COMPACT_ICON_SIZE } : undefined } />
		</IconButton>
	);

	if ( ! interactive ) {
		return button;
	}

	return <Tooltip title={ label }>{ button }</Tooltip>;
}
