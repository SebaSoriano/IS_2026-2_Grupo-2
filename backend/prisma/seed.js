/*
 semilla para rellenar de datos la base de datos usando Faker
*/
import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';
// bcrypt para guardar las contraseñas hasheadas igual que las compara el login
import bcrypt from 'bcryptjs';


// nueva instancia del cliente de prisma, la otra vive aparte en src/config/prisma.js
const prisma = new PrismaClient();
// contraseña de prueba, SOLO para desarrollo
// todos los usuarios del seed usan esta misma contraseña
// roles: el primero de rutUsuarios es Admin, el segundo Veterinaria y el resto Voluntarios
const PASSWORD_DE_PRUEBA = 'admin1234';

async function main() {
    console.log('Poblacion de datos iniciada \n -Limpiando datos anteriores.');
    // los movimientos y los insumos usados se borran primero, porque apuntan a usuarios,
    // insumos y registros medicos que se borran mas abajo
    await prisma.movimiento_insumo.deleteMany();
    await prisma.historial_insumo.deleteMany();
    await prisma.turno.deleteMany();
    await prisma.adopciones.deleteMany();
    await prisma.solicitudes_adopcion.deleteMany();
    await prisma.donaciones.deleteMany();
    await prisma.cuenta_transferencia.deleteMany();
    await prisma.historial_medico.deleteMany();
    await prisma.procedimiento.deleteMany();
    await prisma.agendamiento.deleteMany();
    await prisma.diaSemana.deleteMany();
    await prisma.insumo.deleteMany();
    await prisma.animales.deleteMany();
    await prisma.adoptante.deleteMany();
    await prisma.usuario.deleteMany();

    
    const rutUsuarios = ['11111111-1', '22222222-2', '33333333-3', '44444444-4'];


    const roles = [
        { id: 1, nombre: 'Admin' },
        { id: 2, nombre: 'Veterinaria' },
        { id: 3, nombre: 'Voluntario' },
    ];
    
    console.log('-Creando roles');
    for (const rol of roles) {
        await prisma.rol.upsert({
            where: { id: rol.id },
            update: { nombre: rol.nombre },
            create: rol,
        });
    }

    console.log('-Creando horarios');
    // horario estatico: el id identifica el dia de la semana (1 = Lunes ... 7 = Domingo)
    const dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    for (const [i, dia] of dias.entries()) {
        await prisma.diaSemana.upsert({
            where: { id: i + 1 },
            update: { dia },
            create: { id: i + 1, dia },
        });
    }
    console.log(`Horarios creados: ${dias.length}`);

        // la contraseña se hashea una sola vez, el 10 son las rondas de salt (igual que en el login)
    const contrasenaHash = await bcrypt.hash(PASSWORD_DE_PRUEBA, 10);
    console.log('-Creando usuarios');
    const usuarios = await Promise.all(
        rutUsuarios.map((rut_usuario, i) => {
            const nombre = faker.person.firstName();
            const apellido = faker.person.lastName();

            return prisma.usuario.create({
                data: {
                    rut_usuario,
                    // 1 = Admin, 2 = Veterinaria, 3 = Voluntario (ver la lista de roles más arriba)
                    rol_id: i === 0 ? 1 : i === 1 ? 2 : 3,
                    nombre_usuario: `${nombre} ${apellido}`,
                    correo: faker.internet.email({ firstName: nombre, lastName: apellido }),
                    telefono: '9' + faker.string.numeric(8),
                    contrasena: contrasenaHash,
                    fecha_nacimiento: faker.date.birthdate({ min: 15, max: 65, mode: 'age' }),
                },
            });
        })
    );

    console.log(`Usuarios creados: ${usuarios.length}`);
    console.log(`Para iniciar sesión usa el rut ${rutUsuarios[0]} (Admin) y la contraseña ${PASSWORD_DE_PRUEBA}`);

    console.log('-Creando turnos');
    // bloques de una hora entre las 08:00 y las 20:00, ej: 8 -> "08:00"
    const hora = (h) => `${String(h).padStart(2, '0')}:00`;
    // minutos desde las 00:00 -> "HH:MM", ej: 545 -> "09:05"
    const horaConMinutos = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    // los turnos son de una fecha puntual: se crean desde 3 semanas atras hasta 3 semanas adelante
    const hoy = new Date();
    const hoyUTC = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const UN_DIA = 24 * 60 * 60 * 1000;
    const turnos = [];
    for (let dia = -21; dia <= 21; dia++) {
        const fecha = new Date(hoyUTC + dia * UN_DIA);
        // dia_semana_id es el dia de la semana de la fecha (1 = Lunes ... 7 = Domingo)
        const dia_semana_id = fecha.getUTCDay() || 7;
        for (const rut_usuario of rutUsuarios) {
            // cada usuario se anota mas o menos un tercio de los dias
            if (faker.number.int({ min: 1, max: 3 }) !== 1) continue;

            // a veces se anota en dos turnos el mismo dia (uno en la mañana y otro en la tarde, sin cruzarse)
            const bloques = faker.datatype.boolean({ probability: 0.25 })
                ? [faker.number.int({ min: 8, max: 10 }), faker.number.int({ min: 14, max: 17 })]
                : [faker.number.int({ min: 8, max: 17 })];

            for (const inicio of bloques) {
                turnos.push({
                    rut_usuario,
                    fecha,
                    dia_semana_id,
                    hora_inicio: hora(inicio),
                    // a veces se registra solo la llegada (hora_fin null)
                    hora_fin: faker.datatype.boolean() ? hora(inicio + faker.number.int({ min: 1, max: 2 })) : null,
                    // solo los turnos que ya pasaron pueden tener llegada: entre 10 min antes y 40 min despues del inicio
                    hora_llegada: dia <= 0 && faker.datatype.boolean({ probability: 0.7 })
                        ? horaConMinutos(inicio * 60 + faker.number.int({ min: -10, max: 40 }))
                        : null,
                });
            }
        }
    }
    const resultadoTurnos = await prisma.turno.createMany({ data: turnos });
    console.log(`Turnos creados: ${resultadoTurnos.count}`);

    console.log('-Creando cuentas de transferencia');
    await prisma.cuenta_transferencia.createMany({
        data: [
            { banco: 'Banco Estado', tipo_cuenta: 'rut', numero_cuenta: '11111111',
              titular_nombre: usuarios[0].nombre_usuario, titular_rut: rutUsuarios[0],
              correo: usuarios[0].correo, rut_usuario: rutUsuarios[0] },
            { banco: 'Banco de Chile', tipo_cuenta: 'vista', numero_cuenta: '000122223333',
              titular_nombre: usuarios[1].nombre_usuario, titular_rut: rutUsuarios[1],
              correo: usuarios[1].correo, rut_usuario: rutUsuarios[1] },
        ],
    });

    console.log('-Creando insumos');
    const fechaBase = new Date();
    const fechaRelativa = (dias) => {
        const fecha = new Date(fechaBase);
        fecha.setUTCDate(fecha.getUTCDate() + dias);
        return fecha;
    };
    const insumos = [
        { tipo_insumo: 'Alimentación', unidad_medida: 'kg', dias_ingreso: -6, dias_vencimiento: 266, descripcion: 'Saco de alimento seco para perros adultos de 15 kg', cantidad: 15, registros: 3, rut_usuario: '11111111-1' },
        { tipo_insumo: 'Alimentación', unidad_medida: 'kg', dias_ingreso: -5, dias_vencimiento: 236, descripcion: 'Saco de alimento seco para gatos adultos de 10 kg', cantidad: 10, registros: 3, rut_usuario: '11111111-1' },
        { tipo_insumo: 'Alimentación', unidad_medida: 'unidad', dias_ingreso: -4, dias_vencimiento: 175, descripcion: 'Alimento húmedo para perros en latas de 400 g, para recuperación o dietas especiales', cantidad: 36, rut_usuario: '22222222-2' },
        { tipo_insumo: 'Higiene y aseo', unidad_medida: 'unidad', dias_ingreso: -6, dias_vencimiento: null, descripcion: 'Arena sanitaria para gatos en bolsas de 10 kg', cantidad: 12, rut_usuario: '22222222-2' },
        { tipo_insumo: 'Salud', unidad_medida: 'unidad', dias_ingreso: -7, dias_vencimiento: 1090, descripcion: 'Gasas estériles para curaciones bajo supervisión veterinaria', cantidad: 10, rut_usuario: '44444444-4' },
        { tipo_insumo: 'Higiene y aseo', unidad_medida: 'unidad', dias_ingreso: -7, dias_vencimiento: null, descripcion: 'Guantes de nitrilo para manejo e higiene', cantidad: 14, rut_usuario: '44444444-4' },
        { tipo_insumo: 'Salud', unidad_medida: 'unidad', tipo_control: 'estado', estado_envase: 'cerrado', dias_ingreso: -5, dias_vencimiento: 725, descripcion: 'Suero fisiológico en frascos de 500 ml para uso veterinario según indicación profesional', cantidad: 20, rut_usuario: '11111111-1' },
        { tipo_insumo: 'Limpieza', unidad_medida: 'unidad', tipo_control: 'estado', estado_envase: 'cerrado', dias_ingreso: -6, dias_vencimiento: 725, descripcion: 'Desinfectante de superficies en bidones de 5 litros para caniles y áreas comunes', cantidad: 6, rut_usuario: '22222222-2' },
        { tipo_insumo: 'Limpieza', unidad_medida: 'unidad', tipo_control: 'estado', estado_envase: 'cerrado', dias_ingreso: -4, dias_vencimiento: 570, descripcion: 'Limpiador enzimático en botellas de 1 litro para eliminar olores en espacios de animales', cantidad: 9, rut_usuario: '44444444-4' },
        { tipo_insumo: 'Limpieza', unidad_medida: 'unidad', dias_ingreso: -7, dias_vencimiento: null, descripcion: 'Bolsas resistentes para residuos', cantidad: 25, rut_usuario: '11111111-1' },
        { tipo_insumo: 'Accesorios y juguetes', unidad_medida: 'unidad', dias_ingreso: -5, dias_vencimiento: null, descripcion: 'Correas de 1.5 m para paseos supervisados', cantidad: 10, rut_usuario: '22222222-2' },
        { tipo_insumo: 'Limpieza', unidad_medida: 'unidad', dias_ingreso: -6, dias_vencimiento: null, descripcion: 'Toallas absorbentes para limpieza y cuidado de animales', cantidad: 7, rut_usuario: '44444444-4' },
    ].flatMap(({ dias_ingreso, dias_vencimiento, registros = 1, ...insumo }) => {
        const datosInsumo = {
            ...insumo,
            fecha_ingreso: fechaRelativa(dias_ingreso),
            fecha_vencimiento: dias_vencimiento === null ? null : fechaRelativa(dias_vencimiento),
        };

        return Array.from({ length: registros }, (_, indice) => ({
            ...datosInsumo,
            descripcion: registros === 1
                ? datosInsumo.descripcion
                : `${datosInsumo.descripcion} (${indice + 1} de ${registros})`,
        }));
    });
    const resultadoInsumos = await prisma.insumo.createMany({ data: insumos });
    console.log(`Insumos creados: ${resultadoInsumos.count}`);



    console.log('-Creando animales');
    // Fecha de nacimiento aproximada: hoy menos cierta cantidad de años y meses
    const fechaHace = (anios, meses = 0) => {
        const fecha = new Date();
        fecha.setFullYear(fecha.getFullYear() - anios);
        fecha.setMonth(fecha.getMonth() - meses);
        return fecha;
    };
    // 20 animales de ejemplo entre perros y gatos
        const animales = [
        { nombre_animal: 'Firulais', especie_animal: 'Perro', sexo_animal: 'macho', edad: 4, peso_animal: 18.5, via_ingreso: 'Rescate', observaciones_animal: 'Muy sociable con otros perros' },
        { nombre_animal: 'Canela', especie_animal: 'Perro', sexo_animal: 'hembra', edad: 2, peso_animal: 12.3, via_ingreso: 'Abandono', observaciones_animal: 'Le teme a los ruidos fuertes' },
        { nombre_animal: 'Bruno', especie_animal: 'Perro', sexo_animal: 'macho', edad: 7, peso_animal: 27.0, via_ingreso: 'Entrega voluntaria' },
        { nombre_animal: 'Rocky', especie_animal: 'Perro', sexo_animal: 'macho', edad: 5, peso_animal: 22.4, via_ingreso: 'Rescate', observaciones_animal: 'Cojea levemente de la pata trasera izquierda' },
        { nombre_animal: 'Toby', especie_animal: 'Perro', sexo_animal: 'macho', edad: 1, peso_animal: 8.7, via_ingreso: 'Abandono' },
        { nombre_animal: 'Kiara', especie_animal: 'Perro', sexo_animal: 'hembra', edad: 3, peso_animal: 15.1, via_ingreso: 'Traslado' },
        { nombre_animal: 'Maximiliano', especie_animal: 'Perro', sexo_animal: 'macho', edad: 9, peso_animal: 30.2, via_ingreso: 'Entrega voluntaria', observaciones_animal: 'Perro senior, tranquilo' },
        { nombre_animal: 'Pelusa', especie_animal: 'Perro', sexo_animal: 'hembra', edad: 6, peso_animal: 6.4, via_ingreso: 'Rescate' },
        { nombre_animal: 'Copito', especie_animal: 'Perro', sexo_animal: 'macho', edad: 0, meses: 4, peso_animal: 3.2, via_ingreso: 'Abandono', observaciones_animal: 'Cachorro de unos 4 meses' },
        { nombre_animal: 'Negrita', especie_animal: 'Perro', sexo_animal: 'hembra', edad: 8, peso_animal: 19.8, via_ingreso: 'Rescate' },
        { nombre_animal: 'Manchas', especie_animal: 'Perro', sexo_animal: 'macho', edad: 3, peso_animal: 24.6, via_ingreso: 'Otro' },
        { nombre_animal: 'Michi', especie_animal: 'Gato', sexo_animal: 'macho', edad: 2, peso_animal: 4.1, via_ingreso: 'Rescate' },
        { nombre_animal: 'Luna', especie_animal: 'Gato', sexo_animal: 'hembra', edad: 4, peso_animal: 3.8, via_ingreso: 'Entrega voluntaria', observaciones_animal: 'Esterilizada' },
        { nombre_animal: 'Garfield', especie_animal: 'Gato', sexo_animal: 'macho', edad: 6, peso_animal: 6.2, via_ingreso: 'Abandono', observaciones_animal: 'Necesita dieta controlada' },
        { nombre_animal: 'Nieve', especie_animal: 'Gato', sexo_animal: 'hembra', edad: 1, peso_animal: 2.9, via_ingreso: 'Rescate' },
        { nombre_animal: 'Simba', especie_animal: 'Gato', sexo_animal: 'macho', edad: 3, peso_animal: 4.7, via_ingreso: 'Traslado' },
        { nombre_animal: 'Pantufla', especie_animal: 'Gato', sexo_animal: 'hembra', edad: 10, peso_animal: 4.4, via_ingreso: 'Entrega voluntaria', observaciones_animal: 'Gata senior, muy cariñosa' },
        { nombre_animal: 'Tigre', especie_animal: 'Gato', sexo_animal: 'macho', edad: 5, peso_animal: 5.3, via_ingreso: 'Rescate' },
        { nombre_animal: 'Oreo', especie_animal: 'Gato', sexo_animal: 'macho', edad: 0, meses: 3, peso_animal: 1.6, via_ingreso: 'Abandono', observaciones_animal: 'Gatito de unos 3 meses' },
        { nombre_animal: 'Mostaza', especie_animal: 'Gato', sexo_animal: 'hembra', edad: 7, peso_animal: 5.0, via_ingreso: 'Otro' },
    ].map(({ edad, meses, ...animal }) => ({ ...animal, fecha_nacimiento_animal: fechaHace(edad, meses) }));
    // createManyAndReturn (a diferencia de createMany) devuelve los animales creados con su id,
    // que se necesita para asociarles los registros médicos
    const animalesCreados = await prisma.animales.createManyAndReturn({ data: animales });
    console.log(`Animales creados: ${animalesCreados.length}`);

    console.log('-Creando procedimientos medicos');
    // catalogo de procedimientos comunes en un centro veterinario.
    // el formulario del historial medico los sugiere mientras se escribe el tipo de tratamiento
    const procedimientos = [
        'Control General',
        'Control post operatorio',
        'Vacuna Antirrábica',
        'Vacuna Óctuple',
        'Vacuna triple felina',
        'Vacuna leucemia felina',
        'Vacuna tos de las perreras',
        'Desparasitación',
        'Desparasitación externa (pulgas y garrapatas)',
        'Esterilización',
        'Castración',
        'Implantación de microchip',
        'Curación de herida',
        'Sutura de herida',
        'Retiro de puntos',
        'Limpieza dental',
        'Extracción dental',
        'Corte de uñas',
        'Limpieza de oídos',
        'Examen de sangre (hemograma)',
        'Examen de orina',
        'Examen de deposiciones',
        'Radiografía',
        'Ecografía',
        'Fluidoterapia (suero)',
        'Administración de antibiótico',
        'Administración de antiinflamatorio',
        'Tratamiento dermatológico',
        'Baño medicado',
        'Hospitalización',
    ];
    const resultadoProcedimientos = await prisma.procedimiento.createMany({
        data: procedimientos.map((nombre) => ({ nombre })),
    });
    console.log(`Procedimientos creados: ${resultadoProcedimientos.count}`);

    console.log('-Creando historial medico');
    const veterinarios = ['Dra. Sofía González', 'Dr. Alan Arriagada', 'Dra. Camila Rojas'];
    // los tratamientos del historial de prueba se escriben igual que en el catalogo de arriba
    const tratamientos = ['Control General', 'Vacuna Antirrábica', 'Desparasitación', 'Curación de herida', 'Esterilización'];
    // la vacuna múltiple es distinta según la especie
    const vacunaSegunEspecie = { Perro: 'Vacuna Óctuple', Gato: 'Vacuna triple felina' };
    const historial = [];
    for (const animal of animalesCreados) {
        // cada animal recibe entre 1 y 4 registros, en fechas pasadas del último año.
        // las fechas quedan a las 00:00 UTC, igual que las que guarda el backend
        const cantidad = faker.number.int({ min: 1, max: 4 });
        for (let i = 0; i < cantidad; i++) {
            const diasAtras = faker.number.int({ min: 1, max: 365 });
            historial.push({
                id_animal: animal.id_animal,
                tratamiento: faker.helpers.arrayElement([...tratamientos, vacunaSegunEspecie[animal.especie_animal]]),
                fecha_tratamiento: new Date(hoyUTC - diasAtras * UN_DIA),
                veterinario: faker.helpers.arrayElement(veterinarios),
                observaciones: faker.datatype.boolean({ probability: 0.3 }) ? 'Sin complicaciones' : null,
            });
        }
    }
    const resultadoHistorial = await prisma.historial_medico.createMany({ data: historial });
    console.log(`Registros medicos creados: ${resultadoHistorial.count}`);
}
main()
    .catch((e) => {
        console.error(e);
        process.exit(1); //si algo falla, el comando termina con codigo de error y no aparenta que todo salio bien
    })
    .finally(async () => {
        await prisma.$disconnect();
    });