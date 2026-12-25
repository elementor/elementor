import * as React from 'react';
import { Popover } from '@elementor/ui';

import { type IconLibraryAnchor } from './icon-library/get-icon-library-anchor';
import { IconLibraryPopover } from './icon-library/icon-library-popover';

type SvgMediaIconLibraryPopoverProps = {
	anchor: IconLibraryAnchor;
	isOpen: boolean;
	selectedIconClass: string | null;
	selectedIconLibrary: string | null;
	width: number;
	onClose: () => void;
	onSelect: ( icon: { value: string; library: string } ) => void;
};

export const SvgMediaIconLibraryPopover = ( {
	anchor,
	isOpen,
	selectedIconClass,
	selectedIconLibrary,
	width,
	onClose,
	onSelect,
}: SvgMediaIconLibraryPopoverProps ) => (
	<Popover
		disableScrollLock
		open={ isOpen }
		onClose={ onClose }
		anchorReference="anchorPosition"
		anchorPosition={ { top: anchor.top, left: anchor.left } }
		anchorOrigin={ { vertical: 'top', horizontal: 'left' } }
		transformOrigin={ { vertical: 'top', horizontal: 'left' } }
		marginThreshold={ 0 }
		PaperProps={ {
			sx: {
				width,
				minWidth: width,
				maxWidth: width,
				m: 0,
			},
		} }
	>
		<IconLibraryPopover
			open={ isOpen }
			selectedIconClass={ selectedIconClass }
			selectedIconLibrary={ selectedIconLibrary }
			onSelect={ onSelect }
			onClose={ onClose }
			width={ width }
		/>
	</Popover>
);
