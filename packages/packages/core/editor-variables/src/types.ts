import type * as React from 'react';
import { type Unit } from '@elementor/editor-controls';
import { type StyleVariables, type Variable } from '@elementor/editor-styles';
import { type VirtualizedItem } from '@elementor/editor-ui';

export type { StyleVariables, Variable };

export type ExtendedVirtualizedItem = VirtualizedItem< 'item', string > & {
	icon: React.ReactNode;
	secondaryText: string;
	onEdit?: () => void;
};

export type ExtendedUnit = 'auto' | 'custom';

export type SizeValue = {
	size: number | string | null;
	unit: Unit | ExtendedUnit;
};

export type NormalizedVariable = {
	key: string;
	label: string;
	value: string;
	order?: number;
	sync_to_v3?: boolean;
};
