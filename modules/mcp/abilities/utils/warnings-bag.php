<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\AtomicWidgets\Utils\Menu_Submenu_Reconciler;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Warnings_Bag {

	/**
	 * @var array<array{code: string, config_id: ?string, message: string}>
	 */
	private array $warnings = [];

	public static function make(): self {
		return new self();
	}

	public static function get_details_schema(): array {
		return [
			'type' => 'array',
			'description' => 'One entry per warning. Every warning means one field was skipped or adjusted and the rest was saved; fix that field on config_id with a follow-up call.',
			'items' => [
				'type' => 'object',
				'properties' => [
					'code' => [ 'type' => 'string' ],
					'config_id' => [ 'type' => [ 'string', 'null' ] ],
					'message' => [ 'type' => 'string' ],
					'data' => [
						'type' => 'object',
						'description' => 'Machine-readable detail, only on warnings that have it. For the CSS warnings: declarations, the CSS declarations the message lists, so they need not be parsed out of the message.',
						'properties' => [
							'declarations' => [
								'type' => 'array',
								'items' => [ 'type' => 'string' ],
							],
						],
					],
				],
			],
		];
	}

	public static function get_omitted_schema(): array {
		return [
			'type' => 'array',
			'description' => 'Content that was left out or changed because it would have produced an invalid page, so nothing was saved in a broken state. One entry per item: what was affected, what was done (link_removed keeps the element and drops its link, element_removed drops the element, setting_reset keeps the element and turns a setting back off), why, and which element it conflicts with. Re-create it in a valid place with a follow-up call if it is still needed.',
			'items' => [
				'type' => 'object',
				'properties' => [
					'code' => [ 'type' => 'string' ],
					'element_id' => [ 'type' => 'string' ],
					'element_type' => [ 'type' => 'string' ],
					'action' => [
						'type' => 'string',
						'enum' => [ 'link_removed', 'element_removed', 'move_skipped', 'delete_skipped', 'duplicate_skipped', Menu_Submenu_Reconciler::ACTION_SETTING_RESET ],
					],
					'reason' => [ 'type' => 'string' ],
					'conflicts_with' => [ 'type' => 'string' ],
				],
			],
		];
	}

	/**
	 * @param string      $code      The warning code.
	 * @param string      $message   The message for people, translated.
	 * @param string|null $config_id The config the warning is about, if any.
	 * @param array       $data      Optional machine-readable detail (such as the CSS declarations the message lists),
	 *                               for callers that must not parse the translated message.
	 */
	public function add( string $code, string $message, ?string $config_id = null, array $data = [] ): self {
		$warning = [
			'code' => $code,
			'config_id' => $config_id,
			'message' => null === $config_id ? $message : sprintf( '[%s] %s', $config_id, $message ),
		];

		if ( ! empty( $data ) ) {
			$warning['data'] = $data;
		}

		$this->warnings[] = $warning;

		return $this;
	}

	public function merge( Warnings_Bag $other ): self {
		foreach ( $other->all() as $warning ) {
			$this->warnings[] = $warning;
		}

		return $this;
	}

	public function add_to_response( array $response ): array {
		if ( $this->is_empty() ) {
			return $response;
		}

		$response['warnings'] = $this->messages();
		$response['warning_details'] = $this->all();

		return $response;
	}

	public function is_empty(): bool {
		return empty( $this->warnings );
	}

	/**
	 * @return array<array{code: string, config_id: ?string, message: string}>
	 */
	public function all(): array {
		return $this->warnings;
	}

	/**
	 * @return string[]
	 */
	public function messages(): array {
		return array_column( $this->warnings, 'message' );
	}

	/**
	 * @return string[]
	 */
	public function codes(): array {
		return array_values( array_unique( array_column( $this->warnings, 'code' ) ) );
	}
}
