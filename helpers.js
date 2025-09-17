import dotenv from "dotenv";
dotenv.config();

const getTokenBalance = async (token) => {
    const response = await fetch(
        `${process.env.API_URL}/user/token-list?address=${process.env.WALLET_ADDRESS}&page=1&limit=1&search=${token}`
    );
    const data = await response.json();
    if (data?.error) {
        return { success: false, message: data.error };
    }
    return { success: true, data: data?.data?.token[0]?.quantity };
};

const getTokensPrices = async (token0, token1) => {
    const response = await fetch(`${process.env.API_URL}/v1/trade/price-multiple`, {
        method: "POST",
        body: JSON.stringify({ tokens: [token0, token1] }),
        headers: {
            "Content-Type": "application/json",
        },
    });
    const data = await response.json();

    if (data?.error) {
        return { success: false, message: data.error };
    }

    return { success: true, data: data?.data };
};

export { getTokenBalance, getTokensPrices };