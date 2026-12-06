<?php

namespace Database\Factories;

use App\Models\Project;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Project>
 */
class ProjectFactory extends Factory
{
    protected $model = Project::class;

    public function definition(): array
    {
        return [
            'project_code' => $this->faker->unique()->numerify('######00'),
            'project_name' => $this->faker->words(2, true),
            'country' => null,
            'latitude' => null,
            'longitude' => null,
        ];
    }
}
